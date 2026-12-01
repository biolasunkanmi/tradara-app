export interface SequencedAgentEvent {
  type?: string;
  taskId?: string;
  requestId?: string;
  sequence?: number;
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

export function getAgentEventTaskId(
  event: SequencedAgentEvent,
  fallbackTaskId?: string
): string | undefined {
  if (typeof event.taskId === 'string' && event.taskId) return event.taskId;
  const metadataTaskId = event.metadata?.taskId;
  if (typeof metadataTaskId === 'string' && metadataTaskId) return metadataTaskId;
  return fallbackTaskId;
}

export function createAgentEventDeduper() {
  const lastSequenceByTask = new Map<string, number>();
  const seenUnsequencedEvents = new Set<string>();

  return {
    lastSequence(taskId: string): number {
      return lastSequenceByTask.get(taskId) || 0;
    },
    clear(): void {
      lastSequenceByTask.clear();
      seenUnsequencedEvents.clear();
    },
    accept(event: SequencedAgentEvent, fallbackTaskId?: string): boolean {
      const taskId = getAgentEventTaskId(event, fallbackTaskId);
      if (typeof event.sequence === 'number' && taskId) {
        const lastSequence = lastSequenceByTask.get(taskId) || 0;
        if (event.sequence <= lastSequence) return false;
        lastSequenceByTask.set(taskId, event.sequence);
        return true;
      }

      const eventKey = [
        taskId || '',
        event.requestId || '',
        event.type || '',
        event.timestamp || '',
      ].join(':');
      if (seenUnsequencedEvents.has(eventKey)) return false;
      seenUnsequencedEvents.add(eventKey);
      if (seenUnsequencedEvents.size > 512) {
        const oldest = seenUnsequencedEvents.values().next().value;
        if (oldest) seenUnsequencedEvents.delete(oldest);
      }
      return true;
    },
  };
}

export function isAgentTaskTerminal(status?: string): boolean {
  return Boolean(status && [
    'completed',
    'failed',
    'cancelled',
    'waiting_approval',
    'uncertain',
    'recoverable',
  ].includes(status));
}
