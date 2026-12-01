type Row = Record<string, unknown>;

const tasks = new Map<string, Row>();
const steps = new Map<string, Row>();
const executions = new Map<string, Row>();
const approvals = new Map<string, Row>();
const events: Row[] = [];

function row(value: Row): Row {
  return { ...value };
}

function matchesFilter(value: unknown, filter: unknown): boolean {
  if (filter === null) return value == null;
  if (filter && typeof filter === 'object' && value instanceof Date) {
    const dateFilter = filter as Row;
    if (dateFilter.gt instanceof Date) return value > dateFilter.gt;
    if (dateFilter.gte instanceof Date) return value >= dateFilter.gte;
    if (dateFilter.lt instanceof Date) return value < dateFilter.lt;
    if (dateFilter.lte instanceof Date) return value <= dateFilter.lte;
  }
  return value === filter;
}

function taskKey(where: Row): string {
  return String(where.taskId);
}

function stepKey(where: Row): string {
  const compound = where.taskId_stepId as Row;
  return `${compound.taskId}:${compound.stepId}`;
}

function executionKey(where: Row): string {
  const compound = where.taskId_requestId_callId_attempt as Row;
  return `${compound.taskId}:${compound.requestId}:${compound.callId}:${compound.attempt}`;
}

const agentTask = {
  findUnique: jest.fn(async ({ where }: { where: Row }) => {
    const result = tasks.get(taskKey(where));
    return result ? row(result) : null;
  }),
  findMany: jest.fn(async ({ where, take, orderBy }: {
    where?: Row;
    take?: number;
    orderBy?: unknown;
  }) => {
    let results = [...tasks.values()].filter((task) => {
      if (!where) return true;
      if (where.status && typeof where.status === 'object') {
        const statusFilter = where.status as Row;
        if (
          Array.isArray(statusFilter.in) &&
          !(statusFilter.in as unknown[]).includes(task.status)
        ) return false;
      } else if (where.status && task.status !== where.status) {
        return false;
      }
      if (
        where.updatedAt &&
        typeof where.updatedAt === 'object' &&
        (where.updatedAt as Row).lt instanceof Date &&
        task.updatedAt instanceof Date &&
        task.updatedAt >= ((where.updatedAt as Row).lt as Date)
      ) return false;
      return true;
    });
    if (orderBy) {
      results = results.sort((a, b) =>
        new Date(String(a.updatedAt)).getTime() -
        new Date(String(b.updatedAt)).getTime()
      );
    }
    return results.slice(0, take).map(row);
  }),
  create: jest.fn(async ({ data }: { data: Row }) => {
    const result = {
      id: `task-row-${String(data.taskId)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 0,
      ...data,
    };
    tasks.set(String(data.taskId), result);
    return row(result);
  }),
  update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const key = taskKey(where);
    const current = tasks.get(key);
    if (!current) throw new Error('Task not found.');
    const result = { ...current, ...data, updatedAt: new Date() };
    tasks.set(key, result);
    return row(result);
  }),
  updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const current = tasks.get(taskKey(where));
    if (!current) return { count: 0 };
    if (
      where.status &&
      typeof where.status === 'string' &&
      current.status !== where.status
    ) return { count: 0 };
    if (
      where.status &&
      typeof where.status === 'object' &&
      Array.isArray((where.status as Row).in) &&
      !((where.status as Row).in as unknown[]).includes(current.status)
    ) return { count: 0 };
    if (
      where.updatedAt instanceof Date &&
      current.updatedAt instanceof Date &&
      current.updatedAt.getTime() !== where.updatedAt.getTime()
    ) return { count: 0 };
    if (where.leaseExpiresAt && current.leaseExpiresAt instanceof Date &&
        current.leaseExpiresAt <= (where.leaseExpiresAt as { gt: Date }).gt) {
      return { count: 0 };
    }
    if (current.userId !== where.userId) return { count: 0 };
    if (Number(current.version || 0) !== Number(where.version || 0)) return { count: 0 };
    const result = { ...current };
    for (const [key, value] of Object.entries(data)) {
      if (value && typeof value === 'object' && 'increment' in (value as Row)) {
        result[key] = Number(result[key] || 0) + Number((value as Row).increment);
      } else {
        result[key] = value;
      }
    }
    result.updatedAt = data.updatedAt || new Date();
    tasks.set(taskKey(where), result);
    return { count: 1 };
  }),
};

const agentStep = {
  findMany: jest.fn(async ({ where }: { where: Row }) =>
    [...steps.values()].filter((step) =>
      (!where.taskId || step.taskId === where.taskId) &&
      (!where.status || step.status === where.status)
    ).map(row)
  ),
  update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const compound = where.taskId_stepId as Row;
    const key = `${compound.taskId}:${compound.stepId}`;
    const current = steps.get(key);
    if (!current) throw new Error('Step not found.');
    const result = { ...current, ...data, updatedAt: new Date() };
    steps.set(key, result);
    return row(result);
  }),
  upsert: jest.fn(async ({ where, create, update }: {
    where: Row;
    create: Row;
    update: Row;
  }) => {
    const key = stepKey(where);
    const result = {
      id: `step-row-${key}`,
      updatedAt: new Date(),
      ...(steps.get(key) || create),
      ...update,
    };
    steps.set(key, result);
    return row(result);
  }),
  findFirst: jest.fn(async ({ where }: { where: Row }) =>
    [...steps.values()].find((step) =>
      step.taskId === where.taskId &&
      step.stepId === where.stepId &&
      (!where.status || step.status === where.status) &&
      step.status === 'queued'
    ) ? row([...steps.values()].find((step) =>
      step.taskId === where.taskId &&
      step.stepId === where.stepId
    ) as Row) : null
  ),
  updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const current = [...steps.values()].find((step) =>
      (!where.id || step.id === where.id) &&
      (!where.taskId || step.taskId === where.taskId) &&
      (!where.stepId || step.stepId === where.stepId) &&
      (!where.status || step.status === where.status) &&
      (!Object.prototype.hasOwnProperty.call(where, 'leaseOwner') ||
        step.leaseOwner === where.leaseOwner) &&
      (!Object.prototype.hasOwnProperty.call(where, 'leaseExpiresAt') ||
        matchesFilter(step.leaseExpiresAt, where.leaseExpiresAt))
    );
    if (!current) return { count: 0 };
    const result = { ...current };
    for (const [key, value] of Object.entries(data)) {
      if (value && typeof value === 'object' && 'increment' in (value as Row)) {
        result[key] = Number(result[key] || 0) + Number((value as Row).increment);
      } else {
        result[key] = value;
      }
    }
    result.updatedAt = new Date();
    steps.set(`${String(current.taskId)}:${String(current.stepId)}`, result);
    return { count: 1 };
  }),
};

const agentExecution = {
  upsert: jest.fn(async ({ where, create, update }: {
    where: Row;
    create: Row;
    update: Row;
  }) => {
    const key = executionKey(where);
    const result = {
      id: `execution-row-${key}`,
      ...(executions.get(key) || create),
      ...update,
    };
    executions.set(key, result);
    return row(result);
  }),
  update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const key = executionKey(where);
    const current = executions.get(key);
    if (!current) throw new Error('Execution not found.');
    const result = { ...current, ...data };
    executions.set(key, result);
    return row(result);
  }),
  updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const current = [...executions.values()].find((entry) =>
      entry.taskId === where.taskId &&
      entry.requestId === where.requestId &&
      entry.callId === where.callId &&
      Number(entry.attempt || 0) === Number(where.attempt || 0) &&
      (!Object.prototype.hasOwnProperty.call(where, 'reservationOwner') ||
        (where.reservationOwner === null
          ? entry.reservationOwner == null
          : entry.reservationOwner === where.reservationOwner)) &&
      (!where.status || entry.status === where.status) &&
      (!where.outcomeState || entry.outcomeState === where.outcomeState)
    );
    if (!current) return { count: 0 };
    if (
      Object.prototype.hasOwnProperty.call(where, 'leaseExpiresAt') &&
      !matchesFilter(current.leaseExpiresAt, where.leaseExpiresAt)
    ) return { count: 0 };
    if (where.OR) {
      const matched = (where.OR as Row[]).some((filter) =>
        Object.entries(filter).every(([key, condition]) =>
          matchesFilter(current[key], condition)
        )
      );
      if (!matched) return { count: 0 };
    }
    const result = { ...current, ...data };
    executions.set(
      `${String(current.taskId)}:${String(current.requestId)}:${String(current.callId)}:${Number(current.attempt || 0)}`,
      result
    );
    return { count: 1 };
  }),
  findMany: jest.fn(async ({ where }: { where: Row }) =>
    [...executions.values()]
      .filter((entry) => entry.taskId === where.taskId)
      .map(row)
  ),
};

const agentApproval = {
  findFirst: jest.fn(async ({ where, orderBy }: { where: Row; orderBy?: unknown }) =>
    [...approvals.values()].find((approval) =>
      (!where.taskId || approval.taskId === where.taskId) &&
      (!where.userId || approval.userId === where.userId) &&
      (!where.sessionId || approval.sessionId === where.sessionId) &&
      approval.consumedAt === null &&
      (!where.expiresAt ||
        (approval.expiresAt instanceof Date &&
          approval.expiresAt > ((where.expiresAt as Row).gt as Date)))
    ) ? row([...approvals.values()].find((approval) =>
      (!where.taskId || approval.taskId === where.taskId) &&
      (!where.userId || approval.userId === where.userId) &&
      (!where.sessionId || approval.sessionId === where.sessionId) &&
      approval.consumedAt === null
    ) as Row) : null
  ),
  count: jest.fn(async ({ where }: { where: Row }) =>
    [...approvals.values()].filter((approval) =>
      (!where.taskId || approval.taskId === where.taskId) &&
      (!where.userId || approval.userId === where.userId) &&
      (!(where.expiresAt && typeof where.expiresAt === 'object') ||
        (approval.expiresAt instanceof Date &&
          approval.expiresAt > ((where.expiresAt as Row).gt as Date))) &&
      approval.consumedAt === null
    ).length
  ),
  create: jest.fn(async ({ data }: { data: Row }) => {
    const result = {
      id: `approval-row-${String(data.tokenHash)}`,
      createdAt: new Date(),
      consumedAt: null,
      ...data,
    };
    approvals.set(String(data.tokenHash), result);
    return row(result);
  }),
  findUnique: jest.fn(async ({ where }: { where: Row }) => {
    const result = approvals.get(String(where.tokenHash));
    return result ? row(result) : null;
  }),
  update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const key = String(where.tokenHash);
    const current = approvals.get(key);
    if (!current) throw new Error('Approval not found.');
    const result = { ...current, ...data };
    approvals.set(key, result);
    return row(result);
  }),
  updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
    const current = [...approvals.values()].find((approval) =>
      approval.id === where.id &&
      approval.consumedAt === null &&
      approval.expiresAt instanceof Date &&
      where.expiresAt instanceof Object &&
      where.expiresAt !== null &&
      approval.expiresAt > (where.expiresAt as { gt: Date }).gt
    );
    if (!current) return { count: 0 };
    const key = String(current.tokenHash);
    approvals.set(key, { ...current, ...data });
    return { count: 1 };
  }),
};

const agentEvent = {
  createMany: jest.fn(async ({ data }: { data: Row[] }) => {
    const createdAt = new Date();
    events.push(...data.map((entry) => ({
      id: `event-row-${events.length}`,
      createdAt,
      ...entry,
    })));
    return { count: data.length };
  }),
  findFirst: jest.fn(async ({ where, orderBy }: { where: Row; orderBy?: unknown }) =>
    [...events]
      .filter((entry) =>
        entry.taskId === where.taskId &&
        (!where.eventType ||
          (typeof where.eventType === 'object' &&
            Array.isArray((where.eventType as Row).in)
            ? ((where.eventType as Row).in as unknown[]).includes(entry.eventType)
            : entry.eventType === where.eventType))
      )
      .sort((a, b) => Number(b.sequence || 0) - Number(a.sequence || 0))[0]
      ? row([...events]
          .filter((entry) => entry.taskId === where.taskId)
          .sort((a, b) => Number(b.sequence || 0) - Number(a.sequence || 0))[0])
      : null
  ),
  findMany: jest.fn(async ({ where }: { where: Row }) =>
    events
      .filter((entry) => entry.taskId === where.taskId)
      .filter((entry) =>
        !where.sequence ||
        Number(entry.sequence || 0) >
          Number((where.sequence as { gt: number }).gt)
      )
      .sort((a, b) => Number(a.sequence || 0) - Number(b.sequence || 0))
      .map(row)
  ),
};

const prisma = {
  agentTask,
  agentStep,
  agentExecution,
  agentApproval,
  agentEvent,
};

export function resetAgentPrisma(): void {
  tasks.clear();
  steps.clear();
  executions.clear();
  approvals.clear();
  events.length = 0;
  for (const model of Object.values(prisma)) {
    for (const method of Object.values(model)) {
      if (typeof method === 'function' && 'mockClear' in method) {
        method.mockClear();
      }
    }
  }
}

export { prisma };
export default prisma;
