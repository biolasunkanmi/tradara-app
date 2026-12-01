import prisma from '../../lib/prisma';
import { executeAgent } from './agentOrchestrator';
import {
  appendAgentEvents,
  listAgentEvents,
  listAgentExecutions,
} from './agentPersistence';
import { getTaskState, updateTaskState } from './taskStateStore';
import { AgentPlan, AgentPlanStep, AgentTaskState } from './types';

const TERMINAL_TASK_STATES = new Set([
  'completed',
  'failed',
  'cancelled',
]);
const MAX_AUTOMATIC_RECOVERY_ATTEMPTS = 3;

export type CrashRecoveryReport = {
  taskId: string;
  state: string;
  abandonedSteps: string[];
  uncertainExecutions: string[];
  pendingApprovals: number;
  disposition: 'recoverable' | 'waiting_approval' | 'uncertain' | 'active' | 'terminal' | 'failed';
  safeStepsQueued?: string[];
  safeToResume?: boolean;
  resumed?: boolean;
  attempt?: number;
};

export type SafeRecoveryRunner = (
  task: AgentTaskState,
  recoveryWorkerId: string
) => Promise<unknown>;

function isExpired(date: Date | null | undefined, now: Date): boolean {
  return !date || date <= now;
}

async function resumeAgentTask(
  task: AgentTaskState,
  recoveryWorkerId: string
): Promise<void> {
  await executeAgent(
    {
      taskId: task.taskId,
      message: task.originalRequest,
      userId: task.userId,
      conversationId: task.conversationId,
      agent: task.plan.agent,
      intent: task.plan.intent,
      stream: false,
      metadata: { recoveredBy: recoveryWorkerId },
    },
    {
      taskId: task.taskId,
      conversationId: task.conversationId,
      user: task.userId ? { userId: task.userId } : undefined,
      metadata: { recoveredBy: recoveryWorkerId },
    },
    { executeActions: false }
  );
}

export async function inspectAndPrepareRecovery(input: {
  taskId: string;
  ownerId?: string;
  recoveryWorkerId?: string;
}): Promise<CrashRecoveryReport | undefined> {
  const task = await getTaskState(input.taskId, input.ownerId);
  if (!task) return undefined;

  if (TERMINAL_TASK_STATES.has(task.status)) {
    return {
      taskId: input.taskId,
      state: task.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'terminal',
    };
  }
  if (task.status === 'waiting_approval') {
    return {
      taskId: input.taskId,
      state: task.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 1,
      disposition: 'waiting_approval',
    };
  }
  if (task.status === 'uncertain') {
    return {
      taskId: input.taskId,
      state: task.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'uncertain',
    };
  }

  const recoveryWorkerId =
    input.recoveryWorkerId ||
    `recovery_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date();
  const storedTask = await prisma.agentTask.findUnique({
    where: { taskId: input.taskId },
  });
  if (!storedTask) return undefined;

  if (
    storedTask.status === 'recovering' &&
    Date.now() - new Date(storedTask.updatedAt).getTime() < 5 * 60 * 1000
  ) {
    return {
      taskId: input.taskId,
      state: storedTask.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'active',
    };
  }

  const [steps, executions] = await Promise.all([
    prisma.agentStep.findMany({ where: { taskId: input.taskId } }),
    listAgentExecutions(input.taskId),
  ]);
  const activeStep = steps.find(
    (step) => step.status === 'executing' && !isExpired(step.leaseExpiresAt, now)
  );
  const activeExecution = executions.find(
    (execution) =>
      execution.status === 'running' &&
      execution.reservationOwner &&
      !isExpired(execution.leaseExpiresAt, now)
  );

  if (activeStep || activeExecution) {
    return {
      taskId: input.taskId,
      state: task.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'active',
    };
  }

  const claimed = await prisma.agentTask.updateMany({
    where: {
      taskId: input.taskId,
      userId: storedTask.userId,
      version: storedTask.version || 0,
      status: storedTask.status,
      updatedAt: storedTask.updatedAt,
    },
    data: {
      status: 'recovering',
      version: { increment: 1 },
    },
  });
  if (claimed.count !== 1) {
    return {
      taskId: input.taskId,
      state: 'active',
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'active',
    };
  }

  const attempt = Number(storedTask.version || 0) + 1;
  await appendAgentEvents(input.taskId, [{
    type: 'recovery_started',
    requestId: task.requestId || `recovery_${attempt}`,
    timestamp: now.toISOString(),
    status: 'recovering',
    metadata: {
      taskId: input.taskId,
      recoveryWorkerId,
      attempt,
    },
  }]);

  const executionRows = await listAgentExecutions(input.taskId);
  const activeExecutionAfterClaim = executionRows.find(
    (execution) =>
      execution.status === 'running' &&
      execution.reservationOwner &&
      !isExpired(execution.leaseExpiresAt, new Date())
  );
  if (activeExecutionAfterClaim) {
    await prisma.agentTask.updateMany({
      where: {
        taskId: input.taskId,
        userId: storedTask.userId,
        status: 'recovering',
        version: (storedTask.version || 0) + 1,
      },
      data: {
        status: task.status,
        version: { increment: 1 },
      },
    });
    return {
      taskId: input.taskId,
      state: task.status,
      abandonedSteps: [],
      uncertainExecutions: [],
      pendingApprovals: 0,
      disposition: 'active',
      attempt,
    };
  }

  const expiredExecutions = executionRows.filter(
    (execution) =>
      execution.status === 'running' &&
      isExpired(execution.leaseExpiresAt, new Date())
  );
  const uncertainExecutionIds = new Set(
    executionRows
      .filter(
        (execution) =>
          execution.status === 'uncertain' ||
          execution.outcomeState === 'uncertain'
      )
      .map((execution) => execution.callId)
  );
  const priorToolEvent = await prisma.agentEvent.findFirst({
    where: {
      taskId: input.taskId,
      eventType: {
        in: ['tool_started', 'tool_start', 'tool_result', 'step_completed'],
      },
    },
  });
  const completedToolStep = task.plan.steps.some(
    (step) => step.status === 'completed' && Boolean(step.tool)
  );
  const retrySafetyEstablished =
    executionRows.length === 0 &&
    !priorToolEvent &&
    !completedToolStep &&
    uncertainExecutionIds.size === 0;
  const recoveryAttempts =
    Number(task.plan.metadata?.recoveryAttempts || 0) + 1;
  const retryLimitReached =
    recoveryAttempts > MAX_AUTOMATIC_RECOVERY_ATTEMPTS;

  if (expiredExecutions.length > 0) {
    await prisma.agentExecution.updateMany({
      where: {
        taskId: input.taskId,
        status: 'running',
        OR: [
          { reservationOwner: null },
          { leaseExpiresAt: null },
          { leaseExpiresAt: { lte: new Date() } },
        ],
      },
      data: {
        status: 'uncertain',
        outcomeState: 'uncertain',
        uncertainReason: 'The worker stopped before recording a confirmed tool result.',
        completedAt: new Date(),
      },
    });
    for (const execution of expiredExecutions) {
      uncertainExecutionIds.add(execution.callId);
    }
  }

  const abandonedSteps = steps.filter(
    (step) => step.status === 'executing' && isExpired(step.leaseExpiresAt, new Date())
  );
  const safeToQueueSteps = retrySafetyEstablished && !retryLimitReached
    ? abandonedSteps.map((step) => step.stepId)
    : [];
  const pendingApprovals = await prisma.agentApproval.count({
    where: {
      taskId: input.taskId,
      userId: input.ownerId || null,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  const disposition =
    pendingApprovals > 0
      ? 'waiting_approval'
      : uncertainExecutionIds.size > 0 || !retrySafetyEstablished
        ? 'uncertain'
        : retryLimitReached
          ? 'failed'
          : 'recoverable';

  if (abandonedSteps.length > 0) {
    const safeIds = new Set(safeToQueueSteps);
    for (const step of abandonedSteps) {
      await prisma.agentStep.updateMany({
        where: {
          taskId: input.taskId,
          stepId: step.stepId,
          status: 'executing',
          leaseExpiresAt: step.leaseExpiresAt
            ? { lte: new Date() }
            : null,
        },
        data: {
          status: safeIds.has(step.stepId) ? 'queued' : 'failed',
          leaseOwner: null,
          leaseExpiresAt: null,
        },
      });
    }
  }

  const recoveredPlan: AgentPlan = {
    ...task.plan,
    metadata: {
      ...(task.plan.metadata || {}),
      recoveryAttempts,
    },
    steps: task.plan.steps.map((step): AgentPlanStep =>
      abandonedSteps.some((abandoned) => abandoned.stepId === step.id)
        ? {
            ...step,
            status: safeToQueueSteps.includes(step.id) ? 'queued' : 'failed',
            error: safeToQueueSteps.includes(step.id)
              ? undefined
              : 'The interrupted operation requires reconciliation before it can be repeated.',
          }
        : step
    ),
    updatedAt: new Date().toISOString(),
  };
  const completedStepIds = recoveredPlan.steps
    .filter((step) => step.status === 'completed')
    .map((step) => step.id);
  const pendingStepIds = recoveredPlan.steps
    .filter((step) => step.status !== 'completed' && step.status !== 'failed')
    .map((step) => step.id);
  const failedStepIds = recoveredPlan.steps
    .filter((step) => step.status === 'failed')
    .map((step) => step.id);

  await updateTaskState(input.taskId, input.ownerId, {
    plan: recoveredPlan,
    status: disposition,
    pendingStepIds,
    completedStepIds,
    failedStepIds,
    finalOutcome:
      disposition === 'uncertain'
        ? executionRows.length > 0 || priorToolEvent || completedToolStep
          ? 'Durable execution history prevents safe automatic replay; reconcile the task before continuing.'
          : 'An external operation has an uncertain outcome and must be reconciled before continuing.'
        : disposition === 'waiting_approval'
          ? 'The task is waiting for its existing approval to be resolved.'
          : disposition === 'failed'
            ? 'The task exceeded the automatic recovery attempt limit and requires operator review.'
            : safeToQueueSteps.length > 0
              ? 'Safe steps were returned to the queue and will be resumed without repeating recorded tool operations.'
              : 'No tool operation was recorded; the task is safe to resume from its original request.',
  });
  await appendAgentEvents(input.taskId, [{
    type: 'recovery_completed',
    requestId: task.requestId || `recovery_${attempt}`,
    timestamp: new Date().toISOString(),
    status: disposition,
    metadata: {
      taskId: input.taskId,
      recoveryWorkerId,
      attempt,
      abandonedSteps: abandonedSteps.map((step) => step.stepId),
      safeStepsQueued: safeToQueueSteps,
      uncertainExecutions: [...uncertainExecutionIds],
      pendingApprovals,
      safeToResume:
        disposition === 'recoverable' &&
        retrySafetyEstablished &&
        !retryLimitReached,
      recoveryAttempts,
      retrySafetyEstablished,
    },
  }]);

  return {
    taskId: input.taskId,
    state: disposition,
    abandonedSteps: abandonedSteps.map((step) => step.stepId),
    uncertainExecutions: [...uncertainExecutionIds],
    pendingApprovals,
    disposition,
    safeStepsQueued: safeToQueueSteps,
    safeToResume:
      disposition === 'recoverable' &&
      retrySafetyEstablished &&
      !retryLimitReached,
    attempt,
  };
}

export async function recoverStaleAgentTasks(input: {
  workerId: string;
  limit?: number;
  staleAfterMs?: number;
  resumeSafeTask?: SafeRecoveryRunner;
}): Promise<CrashRecoveryReport[]> {
  const limit = Math.max(1, Math.min(input.limit || 25, 100));
  const staleAfterMs = Math.max(60_000, input.staleAfterMs || 5 * 60 * 1000);
  const cutoff = new Date(Date.now() - staleAfterMs);
  const candidates = await prisma.agentTask.findMany({
    where: {
      status: { in: ['planning', 'executing', 'queued', 'recovering', 'recoverable'] },
      updatedAt: { lt: cutoff },
    },
    orderBy: [{ updatedAt: 'asc' }],
    take: limit,
  });
  const reports: CrashRecoveryReport[] = [];

  for (const candidate of candidates) {
    const report = await inspectAndPrepareRecovery({
      taskId: candidate.taskId,
      ownerId: candidate.userId || undefined,
      recoveryWorkerId: input.workerId,
    });
    if (!report) continue;

    if (report.safeToResume) {
      const current = await prisma.agentTask.findUnique({
        where: { taskId: candidate.taskId },
      });
      if (!current || current.status !== 'recoverable') {
        report.disposition = 'active';
        report.state = 'active';
        reports.push(report);
        continue;
      }

      const claimed = await prisma.agentTask.updateMany({
        where: {
          taskId: candidate.taskId,
          userId: current.userId,
          status: 'recoverable',
          version: current.version || 0,
        },
        data: {
          status: 'queued',
          version: { increment: 1 },
          finalOutcome: 'A recovery worker claimed this safe task for resumption.',
        },
      });
      if (claimed.count !== 1) {
        report.disposition = 'active';
        report.state = 'active';
        reports.push(report);
        continue;
      }

      const task = await getTaskState(
        candidate.taskId,
        current.userId || undefined
      );
      if (!task) {
        report.disposition = 'active';
        report.state = 'active';
        reports.push(report);
        continue;
      }

      await appendAgentEvents(candidate.taskId, [{
        type: 'recovery_resume_started',
        requestId: task.requestId || `recovery_${report.attempt || 0}`,
        timestamp: new Date().toISOString(),
        status: 'queued',
        metadata: {
          taskId: candidate.taskId,
          recoveryWorkerId: input.workerId,
          recoveryAttempts: task.plan.metadata?.recoveryAttempts || 0,
        },
      }]);

      try {
        await (input.resumeSafeTask || resumeAgentTask)(task, input.workerId);
        const resumedTask = await prisma.agentTask.findUnique({
          where: { taskId: candidate.taskId },
        });
        report.resumed = true;
        report.state = resumedTask?.status || 'completed';
        report.disposition =
          resumedTask?.status === 'completed' ||
          resumedTask?.status === 'cancelled'
            ? 'terminal'
            : resumedTask?.status === 'failed'
              ? 'failed'
              : resumedTask?.status === 'uncertain'
                ? 'uncertain'
                : resumedTask?.status === 'waiting_approval'
                  ? 'waiting_approval'
                  : 'recoverable';
        await appendAgentEvents(candidate.taskId, [{
          type: 'recovery_resume_completed',
          requestId: task.requestId || `recovery_${report.attempt || 0}`,
          timestamp: new Date().toISOString(),
          status: report.state as AgentTaskState['status'],
          metadata: {
            taskId: candidate.taskId,
            recoveryWorkerId: input.workerId,
            outcome: report.state,
          },
        }]);
      } catch (error: unknown) {
        const errorType = error instanceof Error ? error.name : 'UnknownError';
        console.error('[Tradara Agent Recovery Resume Error]:', {
          workerId: input.workerId,
          taskId: candidate.taskId,
          errorType,
        });
        await appendAgentEvents(candidate.taskId, [{
          type: 'recovery_resume_failed',
          requestId: task.requestId || `recovery_${report.attempt || 0}`,
          timestamp: new Date().toISOString(),
          status: 'recoverable',
          metadata: {
            taskId: candidate.taskId,
            recoveryWorkerId: input.workerId,
            errorType,
          },
        }]);
        report.resumed = false;
        report.state = 'queued';
        report.disposition = 'recoverable';
      }
    }

    reports.push(report);
  }

  return reports;
}

export function startAgentRecoveryWorker(input: {
  workerId: string;
  intervalMs?: number;
  limit?: number;
  staleAfterMs?: number;
}): { runOnce: () => Promise<CrashRecoveryReport[]>; stop: () => void } {
  let running = false;
  const runOnce = async (): Promise<CrashRecoveryReport[]> => {
    if (running) return [];
    running = true;
    try {
      const reports = await recoverStaleAgentTasks(input);
      if (reports.length > 0) {
        console.info('[Tradara Agent Recovery]', {
          workerId: input.workerId,
          inspected: reports.length,
          recoverable: reports.filter((report) => report.disposition === 'recoverable').length,
          uncertain: reports.filter((report) => report.disposition === 'uncertain').length,
          active: reports.filter((report) => report.disposition === 'active').length,
        });
      }
      return reports;
    } catch (error: unknown) {
      console.error('[Tradara Agent Recovery Worker Error]:', error);
      return [];
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => {
    void runOnce();
  }, Math.max(10_000, input.intervalMs || 60_000));
  timer.unref();
  void runOnce();

  return {
    runOnce,
    stop: () => clearInterval(timer),
  };
}
