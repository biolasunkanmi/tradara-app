import { Image as ImageIcon } from 'lucide-react';

export const LibraryView = () => (
  <div className="flex-1 p-6 space-y-4 overflow-y-auto">
    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
      <ImageIcon className="h-4 w-4 text-brand" />
      <span>Library &amp; Media Gallery</span>
    </h3>

    <p className="text-xs text-text-secondary">
      Saved visual assets, marketplace product snapshots, conversation
      resources, and generated design files.
    </p>

    <div className="grid grid-cols-2 gap-3 pt-2">
      <div className="h-28 rounded-xl bg-surface border border-border p-3 flex flex-col justify-between opacity-80">
        <span className="text-[10px] font-mono text-brand">
          MARKETPLACE_UI.png
        </span>
        <span className="text-[11px] text-text-secondary font-medium">
          Dashboard Mockup
        </span>
      </div>
      <div className="h-28 rounded-xl bg-surface border border-border p-3 flex flex-col justify-between opacity-80">
        <span className="text-[10px] font-mono text-brand">
          HERO_BANNER.png
        </span>
        <span className="text-[11px] text-text-secondary font-medium">
          Global Asset
        </span>
      </div>
      <div className="h-28 rounded-xl bg-surface border border-border p-3 flex flex-col justify-between">
        <span className="text-[10px] font-mono text-text-muted">
          AI_CONTEXT
        </span>
        <span className="text-[11px] text-text-secondary font-medium">
          Conversation intelligence
        </span>
      </div>
      <div className="h-28 rounded-xl bg-surface border border-border p-3 flex flex-col justify-between">
        <span className="text-[10px] font-mono text-text-muted">
          PRODUCT_CONTEXT
        </span>
        <span className="text-[11px] text-text-secondary font-medium">
          Active product information
        </span>
      </div>
    </div>
  </div>
);
