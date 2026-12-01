import { ArrowLeft, X } from 'lucide-react';

interface SidebarHeaderProps {
  connectionState: 'ready' | 'connecting' | 'online' | 'error';
  connectionLabel: string;
  threadTitle?: string;
  onClose: () => void;
}

export const SidebarHeader = ({
  connectionState,
  connectionLabel,
  threadTitle,
  onClose
}: SidebarHeaderProps) => (
  <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-surface/95 backdrop-blur-md">
    <div className="flex items-center gap-3 min-w-0">
      <button
        onClick={onClose}
        title="Return to Marketplace"
        aria-label="Return to marketplace"
        className="p-1.5 rounded-lg bg-surface-muted hover:bg-slate-200 dark:hover:bg-slate-800 border border-border text-text-secondary hover:text-text-primary transition-colors flex items-center justify-center shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`h-2.5 w-2.5 rounded-full ${
            connectionState === 'error'
              ? 'bg-rose-500'
              : connectionState === 'connecting'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-blue-500 animate-pulse'
          }`}
        />

        <div className="min-w-0">
          <h2 className="text-xs font-bold tracking-wider text-text-primary flex items-center gap-1.5">
            <span>TRADARA AI</span>
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-blue-500/20 text-blue-400 font-mono border border-blue-500/30">
              AGENTIC
            </span>
          </h2>
          <p className="text-[10px] text-text-muted truncate">
            {connectionLabel}
            {threadTitle ? ` â€¢ ${threadTitle}` : ''}
          </p>
        </div>
      </div>
    </div>

    <button
      onClick={onClose}
      title="Return to Marketplace"
      aria-label="Close Tradara AI"
      className="px-2.5 py-1.5 rounded-xl bg-surface-muted hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-border hover:border-blue-300 dark:hover:border-blue-700 text-text-secondary hover:text-brand transition-colors flex items-center gap-1.5 shadow-sm text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
    >
      <span className="hidden sm:inline">Return</span>
      <X className="h-4 w-4 text-text-muted font-bold" />
    </button>
  </div>
);
