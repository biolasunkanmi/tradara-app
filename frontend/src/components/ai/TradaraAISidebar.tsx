import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatThread, Message, TradaraAISidebarProps } from './types';
import { renderFormattedMessage } from './markdownRenderer';
import { buildHistory, buildProductPayload, resolveProductId } from './utils/chatHelpers';
import { ChatInput } from './components/ChatInput';
import { ErrorBanner } from './components/ErrorBanner';
import { ExploreView } from './components/ExploreView';
import { LibraryView } from './components/LibraryView';
import { ProjectsView } from './components/ProjectsView';
import { SidebarHeader } from './components/SidebarHeader';
import { SidebarNavigation } from './components/SidebarNavigation';
import { ThreadSearchBar } from './components/ThreadSearchBar';
import {
  createAgentEventDeduper,
  getAgentEventTaskId,
} from '../../../../backend/src/ai/agent/agentEventReplay';
import { useThemeContext } from '../../providers/themeContext';

type AiTab = 'chat' | 'library' | 'projects' | 'explore';

type ConnectionState = 'ready' | 'connecting' | 'online' | 'error';

const getWelcomeText = (initialContext?: TradaraAISidebarProps['initialContext']) => {
  if (initialContext?.productName) {
    return `Hello! I’m Tradara AI. I can help you understand, compare, and negotiate "${initialContext.productName}"${initialContext.price ? `, currently listed at ${initialContext.currency || '₦'}${initialContext.price}` : ''}.`;
  }

  return 'Hello! I’m Tradara AI. Ask me anything — general questions, coding, mathematics, business, product research, or marketplace guidance.';
};

export const TradaraAISidebar: React.FC<TradaraAISidebarProps> = ({
  isOpen,
  onClose,
  initialContext,
  isAuthenticated = false,
  currentUser
}) => {
  const [activeTab, setActiveTab] = useState<AiTab>('chat');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMessage, setCurrentMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [connectionState, setConnectionState] = useState<ConnectionState>('ready');
  const [errorMessage, setErrorMessage] = useState('');
  const [generationController, setGenerationController] = useState<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const agentEventDeduperRef = useRef(createAgentEventDeduper());
  const { isDark } = useThemeContext();

  const buyerSession = useMemo(() => {
    if (typeof window === 'undefined') return 'session_fallback';
    const stored = localStorage.getItem('tradara_buyer_session');
    if (stored) return stored;
    const next = `session_${Math.random().toString(36).slice(2, 15)}${Date.now().toString(36)}`;
    localStorage.setItem('tradara_buyer_session', next);
    return next;
  }, []);

  const initialThread: ChatThread = {
    id: 'conv-default-1',
    title: initialContext?.productName ? `Inquiring about ${initialContext.productName}` : 'General AI Assistant',
    category: 'recent',
    preview: initialContext?.productName ? `Ready to explore ${initialContext.productName}.` : 'Ask anything or give Tradara AI an instruction.',
    updatedAt: 'Just now'
  };

  const [threads, setThreads] = useState<ChatThread[]>([initialThread]);
  const [activeThreadId, setActiveThreadId] = useState('conv-default-1');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm1',
      sender: 'ai',
      text: getWelcomeText(initialContext),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const storageKey = `tradara_ai_workspace_${currentUser?.id || buyerSession}`;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return;

      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.threads) && parsed.threads.length > 0) {
        setThreads(parsed.threads);
      }
      if (parsed.activeThreadId) {
        setActiveThreadId(parsed.activeThreadId);
      }
      if (parsed.messagesByThread && typeof parsed.messagesByThread === 'object') {
        const activeMessages = parsed.messagesByThread[parsed.activeThreadId || 'conv-default-1'];
        if (Array.isArray(activeMessages) && activeMessages.length > 0) {
          setMessages(activeMessages);
        }
      }
    } catch (error) {
      console.warn('[Tradara AI] Failed to restore local workspace:', error);
    }
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const previous = localStorage.getItem(storageKey);
      const existing = previous ? JSON.parse(previous) : {};
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          threads,
          activeThreadId,
          messagesByThread: { ...(existing.messagesByThread || {}), [activeThreadId]: messages }
        })
      );
    } catch (error) {
      console.warn('[Tradara AI] Failed to persist workspace:', error);
    }
  }, [threads, messages, activeThreadId, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 150);
    return () => window.clearTimeout(timer);
  }, [isOpen, activeThreadId]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusableElements = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusableElements?.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const getUserInitials = () => {
    if (!isAuthenticated || !currentUser) return '';
    if (currentUser.name) {
      const parts = currentUser.name.trim().split(/\s+/);
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      return currentUser.name.slice(0, 2).toUpperCase();
    }
    if (currentUser.email) return currentUser.email.slice(0, 2).toUpperCase();
    return 'U';
  };

  const userInitials = getUserInitials();
  const isProductContextActive = Boolean(resolveProductId(initialContext));

  const visibleThreads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return threads.filter((thread) => {
      if (!query) return true;
      return [thread.title, thread.preview].some((value) => value.toLowerCase().includes(query));
    });
  }, [searchQuery, threads]);

  const pinnedThreads = visibleThreads.filter((thread) => thread.category === 'pinned');
  const recentThreads = visibleThreads.filter((thread) => thread.category !== 'pinned');

  const connectionLabel =
    connectionState === 'online'
      ? 'AI connected'
      : connectionState === 'connecting'
        ? 'Connecting to backend'
        : connectionState === 'error'
          ? 'Backend unavailable'
          : 'Ready';

  const handleNewChat = () => {
    const newThreadId = `conv-${Date.now()}`;
    const newThread: ChatThread = {
      id: newThreadId,
      title: 'New Conversation',
      category: 'recent',
      preview: 'Start a new conversation…',
      updatedAt: 'Just now'
    };

    setSearchQuery('');
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThreadId);
    setMessages([
      {
        id: `m_${Date.now()}`,
        sender: 'ai',
        text: getWelcomeText(initialContext),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    setCurrentMessage('');
    setErrorMessage('');
  };

  const handleSelectThread = (threadId: string) => {
    setActiveThreadId(threadId);
    const saved = localStorage.getItem(storageKey);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved);
      const nextMessages = parsed.messagesByThread?.[threadId];
      if (Array.isArray(nextMessages) && nextMessages.length > 0) {
        setMessages(nextMessages);
      }
    } catch (error) {
      console.warn('[Tradara AI] Failed to load message thread:', error);
    }
  };

  const handleTogglePin = (event: React.MouseEvent, threadId: string) => {
    event.stopPropagation();
    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== threadId) return thread;
        return {
          ...thread,
          category: thread.category === 'pinned' ? 'recent' : 'pinned'
        };
      })
    );
  };

  const handleStop = () => {
    generationController?.abort();
    setIsGenerating(false);
    setConnectionState('ready');
  };

  const handleSendMessage = async (confirmation = false, pendingTool?: Record<string, unknown>, overrideText?: string) => {
    const text = (overrideText ?? currentMessage).trim();
    if ((!text && !pendingTool) || isGenerating) return;

    const controller = new AbortController();
    setGenerationController(controller);
    setIsGenerating(true);
    setConnectionState('connecting');
    setErrorMessage('');

    const userText = text || 'Confirm Action';
    const now = new Date();
    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: now.toISOString()
    };

    if (text && !pendingTool) {
      setMessages((prev) => [...prev, userMessage]);
      setCurrentMessage('');
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === activeThreadId
            ? {
                ...thread,
                title: thread.title === 'New Conversation' || thread.title === 'General AI Assistant' ? (userText.length > 30 ? `${userText.slice(0, 30)}...` : userText) : thread.title,
                preview: userText,
                updatedAt: 'Just now'
              }
            : thread
        )
      );
    }

    const assistantMessageId = `ai_${Date.now()}`;
    const assistantTimestamp = new Date();
    setMessages((prev) => [
      ...prev,
      {
        id: assistantMessageId,
        sender: 'ai',
        text: '',
        timestamp: assistantTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        createdAt: assistantTimestamp.toISOString(),
        isStreaming: true
      }
    ]);

    let activeTaskId: string | undefined;
    let terminal = false;
    let sequenceGapDetected = false;
    let accumulatedText = '';
    let toolExecutions: NonNullable<Message['toolExecutions']> = [];
    const pendingUnsequencedEvents: Array<Record<string, unknown>> = [];

    try {
      const backendUrl = (import.meta.env.VITE_API_URL || 'https://tradara-backend.onrender.com').replace(/\/+$/, '');
      const endpoint = `${backendUrl}/api/ai/chat`;
      const payload = {
        message: userText,
        history: buildHistory(messages),
        conversationHistory: buildHistory(messages),
        product: buildProductPayload(initialContext),
        itemId: resolveProductId(initialContext),
        buyerSession,
        buyerId: currentUser?.id,
        sessionId: undefined,
        threadId: activeThreadId,
        stream: true,
        userConfirmationConfirmed: confirmation,
        pendingTool
      };

      const updateAssistantMessage = (updates: Partial<Message>) => {
        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantMessageId ? { ...message, ...updates } : message
          )
        );
      };

      const processEvent = async (
        event: Record<string, unknown>,
        replay = false
      ): Promise<void> => {
        const eventTaskId = getAgentEventTaskId(event, activeTaskId);
        if (eventTaskId) activeTaskId = eventTaskId;
        const sequence =
          typeof event.sequence === 'number'
            ? event.sequence
            : typeof (event.metadata as Record<string, unknown> | undefined)?.sequence === 'number'
              ? (event.metadata as Record<string, number>).sequence
              : undefined;
        if (
          !replay &&
          sequenceGapDetected &&
          sequence === undefined &&
          eventTaskId
        ) {
          pendingUnsequencedEvents.push(event);
          return;
        }
        if (!replay && eventTaskId && sequence !== undefined) {
          const lastSequence = agentEventDeduperRef.current.lastSequence(eventTaskId);
          if (sequence > lastSequence + 1) {
            sequenceGapDetected = true;
            return;
          }
        }
        if (!agentEventDeduperRef.current.accept({ ...event, sequence }, activeTaskId)) return;

        const type = String(event.type || event.event || '').toLowerCase();
        const eventStatus = typeof event.status === 'string' ? event.status : undefined;
        const content =
          typeof event.content === 'string'
            ? event.content
            : typeof event.chunk === 'string'
              ? event.chunk
              : typeof event.text === 'string'
                ? event.text
                : undefined;

        if (type === 'text' || type === 'content' || type === 'chunk') {
          if (content) {
            accumulatedText += content;
            updateAssistantMessage({ text: accumulatedText, isStreaming: true });
          }
        }

        if (type === 'tool') {
          const toolName =
            (typeof event.toolName === 'string' && event.toolName) ||
            (typeof event.name === 'string' && event.name) ||
            'Tool';
          const status = typeof event.status === 'string' ? event.status : 'active';
          const currentIndex = toolExecutions.findIndex((tool) => tool.toolName === toolName);
          if (status === 'started' || currentIndex < 0) {
            toolExecutions = [
              ...toolExecutions,
              {
                toolName,
                status,
                result: event.result,
              },
            ];
          } else {
            toolExecutions = toolExecutions.map((tool, index) =>
              index === currentIndex
                ? { ...tool, status, result: event.result || event.error || tool.result }
                : tool
            );
          }
          updateAssistantMessage({ toolExecutions });
        }

        if (type === 'approval_required' || event.requiresApproval === true) {
          const action = (event.pendingAction || event.pendingToolDetails) as
            | { toolName?: string; params?: Record<string, unknown> }
            | undefined;
          if (action?.toolName && action.params) {
            updateAssistantMessage({
              requiresConfirmation: true,
              pendingToolDetails: {
                toolName: action.toolName,
                params: action.params,
              },
            });
          }
        }

        if (type === 'final' || type === 'task_completed' || type === 'task_failed') {
          const finalText =
            (typeof event.response === 'string' && event.response) ||
            (typeof event.message === 'string' && event.message) ||
            content ||
            accumulatedText;
          accumulatedText = finalText;
          toolExecutions =
            Array.isArray(event.toolExecutions)
              ? event.toolExecutions as NonNullable<Message['toolExecutions']>
              : toolExecutions;
          updateAssistantMessage({
            text: finalText,
            isStreaming: false,
            isError: type === 'task_failed' || event.success === false,
            toolExecutions: toolExecutions.length ? toolExecutions : undefined,
          });
          terminal = true;
          if (eventStatus === 'waiting_approval') {
            setConnectionState('online');
          }
        } else if (type === 'error') {
          const message = typeof event.error === 'string' ? event.error : 'Tradara AI could not complete the task.';
          accumulatedText = message;
          updateAssistantMessage({ text: message, isStreaming: false, isError: true });
          setErrorMessage(message);
          terminal = true;
        }
      };

      const replayEvents = async (): Promise<void> => {
        if (!activeTaskId) {
          throw new Error('The task ID was not received, so event replay cannot safely continue.');
        }
        const replayUrl =
          `${endpoint}/tasks/${encodeURIComponent(activeTaskId)}/events` +
          `?afterSequence=${agentEventDeduperRef.current.lastSequence(activeTaskId)}`;
        const replayResponse = await fetch(replayUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          credentials: 'include',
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
          pendingAction?: Record<string, unknown>;
          events?: Array<Record<string, unknown>>;
        };
        const events = Array.isArray(replayBody.events)
          ? replayBody.events.slice().sort(
              (left, right) =>
                (Number(left.sequence) || 0) - (Number(right.sequence) || 0)
            )
          : [];
        for (const replayEvent of events) {
          const event =
            replayEvent.type === 'approval_required' &&
            !(replayEvent.pendingAction as Record<string, unknown> | undefined)?.approvalToken &&
            replayBody.pendingAction
              ? { ...replayEvent, pendingAction: replayBody.pendingAction }
              : replayEvent;
          await processEvent(event, true);
        }
        const taskStatus = replayBody.task?.status;
        if (taskStatus === 'waiting_approval' && replayBody.pendingAction) {
          if (!events.some((event) => event.type === 'approval_required')) {
            await processEvent({
              type: 'approval_required',
              status: taskStatus,
              pendingAction: replayBody.pendingAction,
            }, true);
          }
          terminal = true;
          updateAssistantMessage({ isStreaming: false });
        } else if (
          ['completed', 'failed', 'cancelled', 'uncertain', 'recoverable'].includes(taskStatus || '') &&
          !terminal
        ) {
          await processEvent({
            type: taskStatus === 'completed' ? 'task_completed' : 'task_failed',
            status: taskStatus,
            content: replayBody.task?.finalOutcome,
            success: taskStatus === 'completed',
          }, true);
        }
      };

      const waitBeforeRetry = (milliseconds: number): Promise<void> =>
        new Promise((resolve, reject) => {
          if (controller.signal.aborted) {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
            return;
          }
          const timer = setTimeout(resolve, milliseconds);
          controller.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          }, { once: true });
        });

      const pollForCompletion = async (): Promise<void> => {
        if (!activeTaskId) {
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
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify(payload),
        credentials: 'include',
        signal: controller.signal
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Your session expired. Sign in again before starting this task.');
        }
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody?.error || errorBody?.message || `Tradara AI returned HTTP ${response.status}.`);
      }

      if (response.headers.get('content-type')?.includes('application/json')) {
        const data = await response.json();
        const reply =
          data.reply ||
          data.response ||
          data.message ||
          data.content ||
          'The AI returned an empty response.';
        accumulatedText = reply;
        updateAssistantMessage({
          text: reply,
          isStreaming: false,
          isError: false,
          toolExecutions: data.toolExecutions || data.toolExecution || undefined,
        });
        if (data.sessionId) {
          setThreads((prev) =>
            prev.map((thread) =>
              thread.id === activeThreadId
                ? { ...thread, serverSessionId: data.sessionId }
                : thread
            )
          );
        }
      } else {
        if (!response.body) throw new Error('Tradara AI returned no streaming response body.');
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let streamDone = false;
        const handleBlock = async (block: string): Promise<void> => {
          const rawData = block
            .split(/\r?\n/)
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.replace(/^data:\s?/, ''))
            .join('\n')
            .trim();
          if (!rawData) return;
          if (rawData === '[DONE]') {
            streamDone = true;
            return;
          }
          try {
            await processEvent(JSON.parse(rawData) as Record<string, unknown>);
          } catch (parseError) {
            if (parseError instanceof SyntaxError) {
              accumulatedText += rawData;
              updateAssistantMessage({ text: accumulatedText, isStreaming: true });
              return;
            }
            throw parseError;
          }
        };

        try {
          while (!streamDone) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split(/\r?\n\r?\n/);
            buffer = blocks.pop() || '';
            for (const block of blocks) {
              await handleBlock(block);
              if (streamDone) break;
            }
          }
          buffer += decoder.decode();
          if (buffer.trim()) await handleBlock(buffer);
        } catch (streamError) {
          if (controller.signal.aborted) throw streamError;
        }

        if (sequenceGapDetected && activeTaskId) {
          sequenceGapDetected = false;
          await replayEvents();
          for (const event of pendingUnsequencedEvents) await processEvent(event);
        }
        if (!terminal) await pollForCompletion();
      }

      setConnectionState('online');
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantMessageId
              ? { ...message, text: message.text || 'Generation stopped by the user.', isStreaming: false }
              : message
          )
        );
        setConnectionState('ready');
        return;
      }

      const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message
        : 'Tradara AI could not connect to the intelligence backend.';
      setConnectionState('error');
      setErrorMessage(message);
      setMessages((prev) =>
        prev.map((message) =>
          message.id === assistantMessageId
            ? {
                ...message,
                text: `I couldn't complete that request because the Tradara AI service returned an error.\n\n**Connection error:** ${message}\n\nPlease try again.`,
                isStreaming: false,
                isError: true
              }
            : message
        )
      );
    } finally {
      setIsGenerating(false);
      setGenerationController(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex h-screen h-[100dvh] justify-end bg-slate-950/60 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Tradara AI workspace"
        tabIndex={-1}
        className="flex h-full min-h-0 w-full max-w-[1000px] overflow-hidden border-l border-border bg-surface text-text-primary shadow-2xl"
      >
        <SidebarNavigation
          activeTab={activeTab}
          isAuthenticated={isAuthenticated}
          userInitials={userInitials}
          userTitle={currentUser?.name || currentUser?.email || 'Guest'}
          onTabChange={setActiveTab}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-page">
          <SidebarHeader
            connectionState={connectionState}
            connectionLabel={connectionLabel}
            threadTitle={threads.find((thread) => thread.id === activeThreadId)?.title}
            onClose={onClose}
          />

          {activeTab === 'chat' ? (
            <>
              <ThreadSearchBar
                searchQuery={searchQuery}
                activeThreadId={activeThreadId}
                pinnedThreads={pinnedThreads}
                recentThreads={recentThreads}
                onSearchChange={setSearchQuery}
                onNewChat={handleNewChat}
                onSelectThread={handleSelectThread}
                onTogglePin={handleTogglePin}
              />

              {errorMessage && <ErrorBanner errorMessage={errorMessage} onDismiss={() => setErrorMessage('')} />}

              <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-3 bg-page">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl border px-3 py-2 text-sm shadow-sm ${
                        message.sender === 'user'
                          ? 'border-blue-500/40 bg-blue-600/20 text-blue-50'
                          : message.sender === 'system'
                            ? 'border-border bg-surface-muted text-text-secondary'
                              : 'border-border bg-surface text-text-primary'
                      }`}
                    >
                      {message.isStreaming ? (
                        <div className="flex items-center gap-2 text-blue-300">
                          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-blue-400" />
                          <span>Thinking…</span>
                        </div>
                      ) : (
                        <div className={`prose max-w-none text-[12px] leading-relaxed ${isDark ? 'prose-invert text-slate-100' : 'text-text-primary'}`}>
                          {renderFormattedMessage(message.text)}
                        </div>
                      )}
                      <div className="mt-2 text-[10px] text-slate-500">{message.timestamp}</div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <ChatInput
                inputRef={inputRef}
                currentMessage={currentMessage}
                isProductContextActive={isProductContextActive}
                isGenerating={isGenerating}
                connectionState={connectionState}
                onMessageChange={setCurrentMessage}
                onSubmit={() => void handleSendMessage()}
                onStop={handleStop}
              />
            </>
          ) : activeTab === 'library' ? (
            <LibraryView />
          ) : activeTab === 'projects' ? (
            <ProjectsView />
          ) : (
            <ExploreView />
          )}
        </div>
      </section>
    </div>
  );
};

export default TradaraAISidebar;
