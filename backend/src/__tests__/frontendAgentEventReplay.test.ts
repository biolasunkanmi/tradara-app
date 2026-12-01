import {
  createAgentEventDeduper,
  getAgentEventTaskId,
  isAgentTaskTerminal,
} from '../ai/agent/agentEventReplay';

describe('Tradara agent frontend event replay helpers', () => {
  it('tracks event sequence per task and suppresses duplicate deliveries', () => {
    const deduper = createAgentEventDeduper();
    const first = {
      taskId: 'task-one',
      type: 'tool_start',
      sequence: 1,
      requestId: 'request-one',
    };

    expect(deduper.accept(first)).toBe(true);
    expect(deduper.accept(first)).toBe(false);
    expect(deduper.lastSequence('task-one')).toBe(1);
    expect(
      deduper.accept({
        ...first,
        taskId: 'task-two',
      }),
    ).toBe(true);
    expect(deduper.lastSequence('task-two')).toBe(1);
  });

  it('resolves the task identity from durable event metadata and recognizes terminal states', () => {
    expect(
      getAgentEventTaskId({
        type: 'task_completed',
        metadata: { taskId: 'metadata-task' },
      }),
    ).toBe('metadata-task');
    expect(isAgentTaskTerminal('completed')).toBe(true);
    expect(isAgentTaskTerminal('waiting_approval')).toBe(true);
    expect(isAgentTaskTerminal('executing')).toBe(false);
  });
});
