jest.mock('../lib/prisma', () => require('./support/mockPrisma'));

import prisma from '../lib/prisma';
import {
  appendAgentEvents,
  completeAgentExecution,
  listAgentEvents,
  reserveAgentExecution,
  renewAgentExecutionLease,
  startAgentExecution,
} from '../ai/agent/agentPersistence';
import {
  claimAgentStep,
  createTaskState,
  getTaskState,
  renewAgentStepLease,
  updateTaskState,
  releaseAgentStep,
} from '../ai/agent/taskStateStore';
import { consumeApproval, issueApproval } from '../ai/agent/approvalStore';
import { guestOwnerId, hashGuestToken } from '../ai/agent/guestIdentity';
import {
  inspectAndPrepareRecovery,
  recoverStaleAgentTasks,
} from '../ai/agent/crashRecovery';
import { resetAgentPrisma } from './support/mockPrisma';

describe('durable agent hardening', () => {
  afterEach(() => {
    jest.useRealTimers();
    resetAgentPrisma();
  });

  it('isolates authenticated and guest owners and uses hashed guest identity', async () => {
    await createTaskState({
      taskId: 'owner-task',
      userId: 'user-owner',
      originalRequest: 'private',
      plan: { goal: 'private', intent: 'general_question', agent: 'general', steps: [] },
    });
    await expect(createTaskState({
      taskId: 'owner-task',
      userId: 'other-user',
      originalRequest: 'private',
      plan: { goal: 'private', intent: 'general_question', agent: 'general', steps: [] },
    })).rejects.toThrow();

    const token = 'a'.repeat(64);
    const ownerId = guestOwnerId(token);
    expect(ownerId).toBe(`guest:${hashGuestToken(token)}`);
    await createTaskState({
      taskId: 'guest-persisted-task',
      userId: ownerId,
      originalRequest: 'guest-owned',
      plan: { goal: 'guest-owned', intent: 'general_question', agent: 'general', steps: [] },
    });
    await expect(getTaskState('guest-persisted-task', ownerId))
      .resolves.toMatchObject({ taskId: 'guest-persisted-task', userId: ownerId });
    await expect(getTaskState('guest-persisted-task', guestOwnerId('b'.repeat(64))))
      .rejects.toThrow('Task does not belong');
  });

  it('protects task updates from concurrent version writers', async () => {
    await createTaskState({
      taskId: 'version-task',
      userId: 'owner',
      originalRequest: 'test',
      plan: { goal: 'test', intent: 'general_question', agent: 'general', steps: [] },
    });

    await Promise.all([
      updateTaskState('version-task', 'owner', { status: 'executing' }),
      updateTaskState('version-task', 'owner', { approvalState: 'approved' }),
    ]);
    const row = await prisma.agentTask.findUnique({ where: { taskId: 'version-task' } });
    expect(row.version).toBe(2);
  });

  it('claims a step once and rejects stale lease renewal', async () => {
    await createTaskState({
      taskId: 'lease-task',
      userId: 'owner',
      originalRequest: 'test',
      plan: {
        goal: 'test',
        intent: 'automation',
        agent: 'marketplace',
        steps: [{ id: 'work', description: 'work', status: 'queued' }],
      },
    });

    await expect(claimAgentStep({
      taskId: 'lease-task',
      stepId: 'work',
      ownerId: 'worker-1',
      leaseMs: 1000,
    })).resolves.toBe(true);
    await expect(claimAgentStep({
      taskId: 'lease-task',
      stepId: 'work',
      ownerId: 'worker-2',
      leaseMs: 1000,
    })).resolves.toBe(false);
    await expect(renewAgentStepLease({
      taskId: 'lease-task',
      stepId: 'work',
      ownerId: 'worker-2',
      leaseMs: 1000,
    })).resolves.toBe(false);
    await expect(releaseAgentStep({
      taskId: 'lease-task',
      stepId: 'work',
      ownerId: 'worker-1',
      status: 'completed',
    })).resolves.toBe(true);
  });

  it('does not steal an expired step until recovery classifies it as safe', async () => {
    jest.useFakeTimers();
    await createTaskState({
      taskId: 'expired-lease-task',
      userId: 'owner',
      originalRequest: 'safe recovery',
      plan: {
        goal: 'safe recovery',
        intent: 'automation',
        agent: 'marketplace',
        steps: [{ id: 'safe-step', description: 'safe step', status: 'queued' }],
      },
    });
    await expect(claimAgentStep({
      taskId: 'expired-lease-task',
      stepId: 'safe-step',
      ownerId: 'worker-old',
      leaseMs: 1000,
    })).resolves.toBe(true);

    await jest.advanceTimersByTimeAsync(1001);
    await expect(claimAgentStep({
      taskId: 'expired-lease-task',
      stepId: 'safe-step',
      ownerId: 'worker-new',
      leaseMs: 1000,
    })).resolves.toBe(false);
    await expect(releaseAgentStep({
      taskId: 'expired-lease-task',
      stepId: 'safe-step',
      ownerId: 'worker-old',
      status: 'completed',
    })).resolves.toBe(false);

    const recovery = await inspectAndPrepareRecovery({
      taskId: 'expired-lease-task',
      ownerId: 'owner',
    });
    expect(recovery).toMatchObject({
      disposition: 'recoverable',
      safeStepsQueued: ['safe-step'],
      safeToResume: true,
      attempt: expect.any(Number),
    });
    await expect(claimAgentStep({
      taskId: 'expired-lease-task',
      stepId: 'safe-step',
      ownerId: 'worker-new',
      leaseMs: 1000,
    })).resolves.toBe(true);
  });

  it('rejects stale execution writes and marks expired external work uncertain', async () => {
    jest.useFakeTimers();
    await createTaskState({
      taskId: 'stale-execution-task',
      userId: 'owner',
      originalRequest: 'external action',
      plan: {
        goal: 'external action',
        intent: 'automation',
        agent: 'marketplace',
        steps: [{ id: 'write-step', description: 'write item', status: 'queued' }],
      },
    });
    await expect(claimAgentStep({
      taskId: 'stale-execution-task',
      stepId: 'write-step',
      ownerId: 'worker-old',
      leaseMs: 1000,
    })).resolves.toBe(true);
    await startAgentExecution({
      taskId: 'stale-execution-task',
      requestId: 'stale-request',
      userId: 'owner',
      toolCall: { id: 'stale-call', name: 'write_item', args: { itemId: 'item-1' } },
      startedAt: new Date(),
    });
    await expect(reserveAgentExecution({
      taskId: 'stale-execution-task',
      requestId: 'stale-request',
      callId: 'stale-call',
      ownerId: 'worker-old',
      leaseMs: 1000,
    })).resolves.toBe(true);
    await jest.advanceTimersByTimeAsync(1001);

    await expect(renewAgentExecutionLease({
      taskId: 'stale-execution-task',
      requestId: 'stale-request',
      callId: 'stale-call',
      ownerId: 'worker-old',
      leaseMs: 1000,
    })).resolves.toBe(false);
    await expect(completeAgentExecution({
      taskId: 'stale-execution-task',
      requestId: 'stale-request',
      callId: 'stale-call',
      ownerId: 'worker-old',
      result: { callId: 'stale-call', name: 'write_item', success: true },
    })).rejects.toThrow('execution lease was lost');

    const recovery = await inspectAndPrepareRecovery({
      taskId: 'stale-execution-task',
      ownerId: 'owner',
    });
    expect(recovery).toMatchObject({
      disposition: 'uncertain',
      uncertainExecutions: ['stale-call'],
    });
    expect(recovery?.safeStepsQueued).toEqual([]);
    await expect(claimAgentStep({
      taskId: 'stale-execution-task',
      stepId: 'write-step',
      ownerId: 'worker-new',
      leaseMs: 1000,
    })).resolves.toBe(false);
  });

  it('allows only one recovery worker to claim a task at a time', async () => {
    await createTaskState({
      taskId: 'recovery-claim-task',
      userId: 'owner',
      originalRequest: 'recover safely',
      plan: {
        goal: 'recover safely',
        intent: 'automation',
        agent: 'marketplace',
        steps: [],
      },
    });
    const reports = await Promise.all([
      inspectAndPrepareRecovery({
        taskId: 'recovery-claim-task',
        ownerId: 'owner',
        recoveryWorkerId: 'recovery-a',
      }),
      inspectAndPrepareRecovery({
        taskId: 'recovery-claim-task',
        ownerId: 'owner',
        recoveryWorkerId: 'recovery-b',
      }),
    ]);
    expect(reports.filter((report) => report?.disposition === 'recoverable')).toHaveLength(1);
    expect(reports.filter((report) => report?.disposition === 'active')).toHaveLength(1);
  });

  it('scans stale tasks with a bounded recovery batch', async () => {
    jest.useFakeTimers();
    await createTaskState({
      taskId: 'stale-batch-task',
      userId: 'owner',
      originalRequest: 'recover after restart',
      plan: {
        goal: 'recover after restart',
        intent: 'automation',
        agent: 'marketplace',
        steps: [],
      },
    });
    await updateTaskState('stale-batch-task', 'owner', { status: 'executing' });
    await jest.advanceTimersByTimeAsync(60_001);

    const resumeSafeTask = jest.fn(async () => undefined);
    const reports = await recoverStaleAgentTasks({
      workerId: 'recovery-worker',
      limit: 1,
      staleAfterMs: 60_000,
      resumeSafeTask,
    });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      taskId: 'stale-batch-task',
      disposition: 'recoverable',
      safeToResume: true,
      resumed: true,
    });
    expect(resumeSafeTask).toHaveBeenCalledTimes(1);
    expect(resumeSafeTask).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: 'stale-batch-task' }),
      'recovery-worker'
    );
    expect(prisma.agentTask.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 1 })
    );
  });

  it('does not automatically resume a task with tool events missing execution records', async () => {
    await createTaskState({
      taskId: 'legacy-tool-event-task',
      userId: 'owner',
      originalRequest: 'legacy operation',
      plan: {
        goal: 'legacy operation',
        intent: 'automation',
        agent: 'marketplace',
        steps: [],
      },
    });
    await appendAgentEvents('legacy-tool-event-task', [{
      type: 'tool_start',
      requestId: 'legacy-request',
      timestamp: new Date().toISOString(),
    }]);

    const report = await inspectAndPrepareRecovery({
      taskId: 'legacy-tool-event-task',
      ownerId: 'owner',
    });
    expect(report).toMatchObject({
      disposition: 'uncertain',
      safeToResume: false,
    });
  });

  it('records events in monotonic sequence and supports afterSequence replay', async () => {
    await appendAgentEvents('event-task', [
      { type: 'start', requestId: 'request-1', timestamp: new Date().toISOString() },
      { type: 'task_completed', requestId: 'request-1', timestamp: new Date().toISOString() },
    ]);
    const events = await listAgentEvents('event-task', 1);
    expect(events).toHaveLength(1);
    expect(events[0].sequence).toBe(2);
    expect(events[0].payload).not.toHaveProperty('approvalToken');
  });

  it('allows only one approval consumer', async () => {
    const token = await issueApproval({
      taskId: 'approval-task',
      userId: 'owner',
      sessionId: 'session',
      toolName: 'delete_item',
      params: { options: { force: true }, itemId: 'item-1' },
    });
    const results = await Promise.all([
      consumeApproval({
        token,
        taskId: 'approval-task',
        userId: 'owner',
        sessionId: 'session',
        toolName: 'delete_item',
        params: { itemId: 'item-1', options: { force: true } },
      }),
      consumeApproval({
        token,
        taskId: 'approval-task',
        userId: 'owner',
        sessionId: 'session',
        toolName: 'delete_item',
        params: { options: { force: true }, itemId: 'item-1' },
      }),
    ]);
    expect(results.filter((result) => result.valid)).toHaveLength(1);
  });

  it('reserves execution and can mark interrupted work uncertain', async () => {
    await startAgentExecution({
      taskId: 'execution-task',
      requestId: 'request',
      userId: 'owner',
      toolCall: { id: 'call', name: 'write_item', args: { itemId: 'item-1' } },
      startedAt: new Date(),
    });
    await expect(reserveAgentExecution({
      taskId: 'execution-task',
      requestId: 'request',
      callId: 'call',
      ownerId: 'worker-1',
      leaseMs: 30000,
    })).resolves.toBe(true);
    await expect(reserveAgentExecution({
      taskId: 'execution-task',
      requestId: 'request',
      callId: 'call',
      ownerId: 'worker-2',
      leaseMs: 30000,
    })).resolves.toBe(false);
  });

  it('prepares bounded crash recovery without repeating uncertain work', async () => {
    await createTaskState({
      taskId: 'crash-task',
      userId: 'owner',
      originalRequest: 'recover',
      plan: {
        goal: 'recover',
        intent: 'automation',
        agent: 'marketplace',
        steps: [{ id: 'uncertain-step', description: 'write', status: 'executing' }],
      },
    });
    await prisma.agentStep.update({
      where: { taskId_stepId: { taskId: 'crash-task', stepId: 'uncertain-step' } },
      data: {
        status: 'executing',
        leaseExpiresAt: new Date(Date.now() - 1000),
      },
    });
    await startAgentExecution({
      taskId: 'crash-task',
      requestId: 'crash-request',
      userId: 'owner',
      toolCall: { id: 'uncertain-call', name: 'write_item', args: { itemId: '1' } },
      startedAt: new Date(),
    });
    await prisma.agentExecution.update({
      where: {
        taskId_requestId_callId_attempt: {
          taskId: 'crash-task',
          requestId: 'crash-request',
          callId: 'uncertain-call',
          attempt: 0,
        },
      },
      data: { status: 'uncertain', outcomeState: 'uncertain' },
    });

    const report = await inspectAndPrepareRecovery({
      taskId: 'crash-task',
      ownerId: 'owner',
    });
    expect(report).toMatchObject({
      disposition: 'uncertain',
      abandonedSteps: ['uncertain-step'],
      uncertainExecutions: ['uncertain-call'],
    });
  });
});
