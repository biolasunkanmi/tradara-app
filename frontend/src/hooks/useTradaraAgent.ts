import { useCallback, useRef, useState } from 'react';
import {
  createAgentEventDeduper,
  getAgentEventTaskId,
  isAgentTaskTerminal,
} from '../../../backend/src/ai/agent/agentEventReplay';
import {
  type TradaraAgentEvent,
  type TradaraAgentMessage,
  type TradaraAgentRequest,
  type TradaraAgentType,
  type UseTradaraAgentOptions,
  resolveBackendUrl,
} from './tradaraAgentSupport';

export * from './tradaraAgentSupport';

export function useTradaraAgent(options: UseTradaraAgentOptions = {}) {
  const {
    apiEndpoint = '/api/ai/agent',
    backendUrl,
    getAuthToken,
    onEvent,
    onError,
  } = options;

  const [messages, setMessages] = useState<TradaraAgentMessage[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeAgent, setActiveAgent] = useState<TradaraAgentType | null>(null);
  const [activeIntent, setActiveIntent] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('idle');
  const [plan, setPlan] = useState<unknown>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const eventDeduperRef = useRef(createAgentEventDeduper());

  const sendMessage = useCallback(
    async (request: string | TradaraAgentRequest) => {
      const normalizedRequest: TradaraAgentRequest =
        typeof request === 'string' ? { message: request } : request;
      const message = normalizedRequest.message?.trim();

      if (!message || isRunning) {
        return;
      }

      setError(null);
      setIsRunning(true);
      setStatus('starting');

      const userMessageId = `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const assistantMessageId = `assistant_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = new Date().toISOString();

      setMessages((previous) => [
        ...previous,
        { id: userMessageId, sender: 'user', content: message, timestamp },
        {
          id: assistantMessageId,
          sender: 'assistant',
          content: '',
          timestamp,
          isStreaming: true,
        },
      ]);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const token = getAuthToken?.() || null;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const baseUrl = resolveBackendUrl(backendUrl);
        const endpoint = `${baseUrl}${apiEndpoint}`.replace(/\/+$/, '');
        let taskId = normalizedRequest.taskId;
        let terminal = false;
        let streamBuffer = '';
        let accumulatedText = '';
        let sequenceGapDetected = false;
        const pendingUnsequencedEvents: TradaraAgentEvent[] = [];

        const updateAssistantContent = (content: string) => {
          accumulatedText = content;
          setMessages((previous) =>
            previous.map((item) =>
              item.id === assistantMessageId
                ? { ...item, content }
                : item,
            ),
          );
        };

        const processEvent = async (
          event: TradaraAgentEvent,
          replay = false,
        ): Promise<boolean> => {
          const eventTaskId = getAgentEventTaskId(event, taskId);
          if (eventTaskId) taskId = eventTaskId;
          if (
            !replay &&
            sequenceGapDetected &&
            typeof event.sequence !== 'number' &&
            eventTaskId
          ) {
            pendingUnsequencedEvents.push(event);
            return false;
          }
          if (
            !replay &&
            eventTaskId &&
            typeof event.sequence === 'number' &&
            event.sequence > eventDeduperRef.current.lastSequence(eventTaskId) + 1
          ) {
            sequenceGapDetected = true;
            return false;
          }
          if (!eventDeduperRef.current.accept(event, taskId)) return false;

          if (event.agent) setActiveAgent(event.agent);
          if (event.intent) setActiveIntent(event.intent);
          if (event.status) setStatus(event.status);
          if (event.plan) setPlan(event.plan);

          if (event.type === 'content' || event.type === 'text') {
            const chunk = event.content || event.chunk;
            if (chunk) updateAssistantContent(accumulatedText + chunk);
          }

          if (
            event.type === 'final' ||
            event.type === 'task_completed' ||
            event.type === 'task_failed'
          ) {
            const finalResult = event.result as Record<string, unknown> | undefined;
            const finalContent =
              event.content ||
              event.response ||
              event.message ||
              (typeof finalResult?.content === 'string'
                ? finalResult.content
                : undefined);
            if (finalContent) updateAssistantContent(finalContent);
            if (finalResult) {
              setMessages((previous) =>
                previous.map((item) =>
                  item.id === assistantMessageId
                    ? {
                        ...item,
                        metadata: {
                          ...(item.metadata || {}),
                          agent: finalResult.agent || event.agent,
                          intent: finalResult.intent || event.intent,
                          verification: finalResult.verification || event.verification,
                          requestId: finalResult.requestId || event.requestId,
                        },
                      }
                    : item,
                ),
              );
            }
            terminal = true;
            setMessages((previous) =>
              previous.map((item) =>
                item.id === assistantMessageId
                  ? { ...item, isStreaming: false }
                  : item,
              ),
            );
            setStatus(
              event.status ||
                (event.type === 'task_completed' ? 'completed' : 'failed'),
            );
          } else if (event.type === 'error') {
            terminal = true;
            const message = event.error || 'Tradara AI could not complete the task.';
            setError(message);
            setStatus(event.status || 'failed');
            updateAssistantContent(message);
            setMessages((previous) =>
              previous.map((item) =>
                item.id === assistantMessageId
                  ? { ...item, isStreaming: false }
                  : item,
              ),
            );
          }

          try {
            onEvent?.(event);
          } catch (callbackError) {
            console.error('[Tradara Agent Event Callback]', callbackError);
          }
          return true;
        };

        const replayEvents = async (): Promise<void> => {
          if (!taskId) {
            throw new Error('The task ID was not received, so missed events cannot be replayed safely.');
          }
          const afterSequence = eventDeduperRef.current.lastSequence(taskId);
          const eventsUrl =
            `${endpoint}/tasks/${encodeURIComponent(taskId)}/events` +
            `?afterSequence=${afterSequence}`;
          const replayResponse = await fetch(eventsUrl, {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            signal: controller.signal,
          });
          if (replayResponse.status === 401) {
            throw new Error('Your session expired while reconnecting. Sign in again to restore this task.');
          }
          if (replayResponse.status === 404) {
            throw new Error('This task is no longer available for event replay.');
          }
          if (!replayResponse.ok) {
            if (replayResponse.status >= 500 || replayResponse.status === 429) return;
            throw new Error(`Event replay failed with HTTP ${replayResponse.status}.`);
          }

          const replayBody = await replayResponse.json() as {
            task?: { status?: string; finalOutcome?: string };
            taskStatus?: string;
            pendingAction?: TradaraAgentEvent['pendingAction'];
            events?: TradaraAgentEvent[];
          };
          const replayedEvents = Array.isArray(replayBody.events)
            ? replayBody.events.slice().sort(
                (left, right) =>
                  (left.sequence || 0) - (right.sequence || 0),
              )
            : [];
          for (const replayedEvent of replayedEvents) {
            const event =
              replayedEvent.type === 'approval_required' &&
              !replayedEvent.pendingAction?.approvalToken &&
              replayBody.pendingAction
                ? { ...replayedEvent, pendingAction: replayBody.pendingAction }
                : replayedEvent;
            await processEvent(event, true);
          }

          const taskStatus = replayBody.task?.status || replayBody.taskStatus;
          if (
            taskStatus === 'waiting_approval' &&
            replayBody.pendingAction &&
            !replayedEvents.some((event) => event.type === 'approval_required')
          ) {
            await processEvent({
              type: 'approval_required',
              taskId,
              status: taskStatus,
              requiresApproval: true,
              pendingAction: replayBody.pendingAction,
            }, true);
          }

          if (isAgentTaskTerminal(taskStatus) && !terminal) {
            if (
              taskStatus === 'waiting_approval' ||
              taskStatus === 'uncertain' ||
              taskStatus === 'recoverable'
            ) {
              terminal = true;
              setStatus(taskStatus);
              setMessages((previous) =>
                previous.map((item) =>
                  item.id === assistantMessageId
                    ? { ...item, isStreaming: false }
                    : item,
                ),
              );
              if (taskStatus === 'uncertain' || taskStatus === 'recoverable') {
                setError(
                  taskStatus === 'uncertain'
                    ? 'The task has an uncertain external outcome and needs reconciliation.'
                    : 'The task was interrupted and is available for safe recovery.',
                );
              }
              return;
            }
            const eventType =
              taskStatus === 'completed'
                ? 'task_completed'
                : taskStatus === 'failed' || taskStatus === 'cancelled'
                  ? 'task_failed'
                  : 'status';
            await processEvent({
              type: eventType,
              taskId,
              status: taskStatus,
              content: replayBody.task?.finalOutcome,
            }, true);
          }
        };

        const waitBeforeRetry = (milliseconds: number): Promise<void> =>
          new Promise((resolve, reject) => {
            if (controller.signal.aborted) {
              reject(new DOMException('The operation was aborted.', 'AbortError'));
              return;
            }
            const timeout = setTimeout(resolve, milliseconds);
            controller.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(timeout);
                reject(new DOMException('The operation was aborted.', 'AbortError'));
              },
              { once: true },
            );
          });

        const pollForCompletion = async (): Promise<void> => {
          if (!taskId) {
            throw new Error('The connection ended before a task ID was available; the task was not submitted again to avoid duplicate work.');
          }
          let delay = 250;
          for (let attempt = 0; attempt < 10 && !terminal; attempt += 1) {
            await waitBeforeRetry(delay);
            await replayEvents();
            if (terminal) return;
            delay = Math.min(delay * 2, 4000);
          }
          if (!terminal) {
            throw new Error('The task is still running, but event replay reached its retry limit. Reopen the task to continue safely.');
          }
        };

        const response = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({ ...normalizedRequest, message, stream: true }),
          signal: controller.signal,
        });

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('Your session expired. Sign in again before starting this task.');
          }
          let serverMessage = `HTTP ${response.status}`;
          try {
            const json = await response.json();
            serverMessage = json?.error || json?.message || serverMessage;
          } catch {
            // Keep HTTP error.
          }
          throw new Error(serverMessage);
        }

        if (!response.body) {
          throw new Error('Tradara AI returned no streaming response body.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        const handleBlock = async (block: string): Promise<void> => {
          const data = block
            .split(/\r?\n/)
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.replace(/^data:\s?/, ''))
            .join('\n')
            .trim();
          if (!data || data === '[DONE]') return;
          try {
            await processEvent(JSON.parse(data) as TradaraAgentEvent);
          } catch (parseError) {
            if (parseError instanceof SyntaxError) {
              updateAssistantContent(accumulatedText + data);
              return;
            }
            throw parseError;
          }
        };

        let streamInterrupted = false;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            streamBuffer += decoder.decode(value, { stream: true });
            const blocks = streamBuffer.split(/\r?\n\r?\n/);
            streamBuffer = blocks.pop() || '';
            for (const block of blocks) {
              await handleBlock(block);
              if (terminal) break;
            }
            if (terminal) break;
          }
          streamBuffer += decoder.decode();
          if (streamBuffer.trim()) await handleBlock(streamBuffer);
        } catch (streamError) {
          if (controller.signal.aborted) throw streamError;
          streamInterrupted = true;
        }

        if (sequenceGapDetected && taskId) {
          sequenceGapDetected = false;
          await replayEvents();
          for (const pendingEvent of pendingUnsequencedEvents) {
            await processEvent(pendingEvent);
          }
        }
        if (!terminal) await pollForCompletion();

        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantMessageId ? { ...item, isStreaming: false } : item,
          ),
        );
        if (!terminal) setStatus(streamInterrupted ? 'recoverable' : 'completed');
      } catch (caughtError: unknown) {
        if (caughtError instanceof DOMException && caughtError.name === 'AbortError') {
          setStatus('cancelled');
          return;
        }

        const errorObject =
          caughtError instanceof Error
            ? caughtError
            : new Error(
                typeof caughtError === 'object' &&
                  caughtError &&
                  'message' in caughtError &&
                  typeof caughtError.message === 'string'
                  ? caughtError.message
                  : 'Tradara AI request failed.',
              );

        console.error('[Tradara Agent Client]', errorObject);
        setError(errorObject.message);
        setStatus('failed');
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantMessageId
              ? {
                  ...item,
                  content: `I couldn't complete that request because the Tradara AI service returned an error: ${errorObject.message}`,
                  isStreaming: false,
                }
              : item,
          ),
        );
        onError?.(errorObject);
      } finally {
        setIsRunning(false);
        abortControllerRef.current = null;
      }
    },
    [apiEndpoint, backendUrl, getAuthToken, isRunning, onError, onEvent],
  );

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsRunning(false);
    setStatus('cancelled');
  }, []);

  const clearMessages = useCallback(() => {
    stop();
    setMessages([]);
    setError(null);
    setActiveAgent(null);
    setActiveIntent(null);
    setPlan(null);
    setStatus('idle');
    eventDeduperRef.current.clear();
  }, [stop]);

  return {
    messages,
    isRunning,
    error,
    activeAgent,
    activeIntent,
    status,
    plan,
    sendMessage,
    stop,
    clearMessages,
  };
}

export default useTradaraAgent;
