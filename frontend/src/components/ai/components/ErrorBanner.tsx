import { AlertCircle, X } from 'lucide-react';

interface ErrorBannerProps {
  errorMessage: string;
  onDismiss: () => void;
}

export const ErrorBanner = ({
  errorMessage,
  onDismiss
}: ErrorBannerProps) => (
  <div className="mx-3 mb-2 rounded-xl border border-error/30 bg-error/5 px-3 py-2.5">
    <div className="flex items-start gap-2">
      <AlertCircle className="h-4 w-4 text-error flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-semibold text-error">
          AI connection problem
        </p>
        <p className="text-[10px] text-text-secondary mt-0.5 break-words">
          {errorMessage}
        </p>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="text-text-muted hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);
