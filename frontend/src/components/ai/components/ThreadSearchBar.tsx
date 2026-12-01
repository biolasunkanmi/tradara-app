import { Pin, Plus, Search } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { ChatThread } from '../types';

interface ThreadSearchBarProps {
  searchQuery: string;
  activeThreadId: string;
  pinnedThreads: ChatThread[];
  recentThreads: ChatThread[];
  onSearchChange: (value: string) => void;
  onNewChat: () => void;
  onSelectThread: (threadId: string) => void;
  onTogglePin: (event: MouseEvent, threadId: string) => void;
}

export const ThreadSearchBar = ({
  searchQuery,
  activeThreadId,
  pinnedThreads,
  recentThreads,
  onSearchChange,
  onNewChat,
  onSelectThread,
  onTogglePin
}: ThreadSearchBarProps) => (
  <div className="p-3 border-b border-border bg-surface-muted/70 space-y-2.5">
    <div className="flex items-center justify-between gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
        <input
          type="text"
          aria-label="Search conversations"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search conversations..."
          className="w-full min-h-10 bg-surface border border-border rounded-xl pl-9 pr-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-cyan-400"
        />
      </div>

      <button
        onClick={onNewChat}
        className="min-h-10 px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm shadow-blue-900/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>New Chat</span>
      </button>
    </div>

    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
      <div className="text-[10px] font-semibold text-text-muted uppercase tracking-wider px-1.5 py-1 flex items-center gap-1 flex-shrink-0">
        <Pin className="h-3 w-3 text-brand" />
        Chats:
      </div>

      {pinnedThreads.map((thread) => (
        <ThreadChip
          key={thread.id}
          thread={thread}
          active={activeThreadId === thread.id}
          onSelect={onSelectThread}
          onTogglePin={onTogglePin}
          pinned
        />
      ))}

      {recentThreads.slice(0, 5).map((thread) => (
        <ThreadChip
          key={thread.id}
          thread={thread}
          active={activeThreadId === thread.id}
          onSelect={onSelectThread}
          onTogglePin={onTogglePin}
        />
      ))}
    </div>
  </div>
);

interface ThreadChipProps {
  thread: ChatThread;
  active: boolean;
  pinned?: boolean;
  onSelect: (threadId: string) => void;
  onTogglePin: (event: MouseEvent, threadId: string) => void;
}

const ThreadChip = ({
  thread,
  active,
  pinned = false,
  onSelect,
  onTogglePin
}: ThreadChipProps) => (
  <div className="relative flex-shrink-0">
    <button
      onClick={() => onSelect(thread.id)}
      className={`px-2.5 py-1 pr-7 rounded-lg text-[11px] border transition-all truncate max-w-[160px] ${
        active
          ? 'bg-blue-100 border-blue-300 text-blue-900 font-medium dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-100'
          : pinned
            ? 'bg-surface border-border text-text-secondary hover:bg-surface-muted'
            : 'bg-surface-muted border-border text-text-muted hover:text-text-primary hover:bg-surface'
      }`}
    >
      {thread.title}
    </button>
    <button
      onClick={(event) => onTogglePin(event, thread.id)}
      className={`absolute right-1.5 top-1.5 ${
        pinned
          ? 'text-brand hover:text-blue-800 dark:hover:text-blue-200'
          : 'opacity-60 hover:opacity-100 text-text-muted hover:text-brand'
      }`}
      title={pinned ? 'Unpin' : 'Pin'}
    >
      <Pin className="h-2.5 w-2.5" />
    </button>
  </div>
);
