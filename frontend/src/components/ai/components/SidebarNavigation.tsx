import {
  Compass,
  FolderKanban,
  Image as ImageIcon,
  MessageSquare,
  Settings,
  Sparkles,
  User
} from 'lucide-react';

type AiTab = 'chat' | 'library' | 'projects' | 'explore';

interface SidebarNavigationProps {
  activeTab: AiTab;
  isAuthenticated: boolean;
  userInitials: string;
  userTitle?: string;
  onTabChange: (tab: AiTab) => void;
}

export const SidebarNavigation = ({
  activeTab,
  isAuthenticated,
  userInitials,
  userTitle,
  onTabChange
}: SidebarNavigationProps) => (
  <div aria-label="Tradara AI workspace navigation" className="w-16 bg-surface-muted border-r border-border flex flex-col items-center py-4 justify-between select-none">
    <div className="space-y-4 flex flex-col items-center">
      <div
        className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-400 flex items-center justify-center shadow-lg shadow-blue-500/20 cursor-pointer"
        title="Tradara AI"
      >
        <Sparkles className="h-5 w-5 text-white" />
      </div>

      <div className="w-8 h-px bg-border" />

      <button
        onClick={() => onTabChange('chat')}
        title="Chat Workspace"
        className={`p-2.5 rounded-xl transition-all ${
          activeTab === 'chat'
            ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800'
            : 'text-text-muted hover:text-brand hover:bg-surface border border-transparent'
        }`}
      >
        <MessageSquare className="h-5 w-5" />
      </button>

      <button
        onClick={() => onTabChange('library')}
        title="Library & Media"
        className={`p-2.5 rounded-xl transition-all ${
          activeTab === 'library'
            ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800'
            : 'text-text-muted hover:text-brand hover:bg-surface border border-transparent'
        }`}
      >
        <ImageIcon className="h-5 w-5" />
      </button>

      <button
        onClick={() => onTabChange('projects')}
        title="Projects"
        className={`p-2.5 rounded-xl transition-all ${
          activeTab === 'projects'
            ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800'
            : 'text-text-muted hover:text-brand hover:bg-surface border border-transparent'
        }`}
      >
        <FolderKanban className="h-5 w-5" />
      </button>

      <button
        onClick={() => onTabChange('explore')}
        title="Explore Intelligence"
        className={`p-2.5 rounded-xl transition-all ${
          activeTab === 'explore'
            ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800'
            : 'text-text-muted hover:text-brand hover:bg-surface border border-transparent'
        }`}
      >
        <Compass className="h-5 w-5" />
      </button>
    </div>

    <div className="space-y-3 flex flex-col items-center">
      <button
        className="p-2.5 rounded-xl text-text-muted hover:text-brand hover:bg-surface transition-colors"
        title="Settings"
      >
        <Settings className="h-5 w-5" />
      </button>

      {isAuthenticated && userInitials ? (
        <div
          className="h-9 w-9 rounded-full bg-blue-100 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-xs font-bold text-blue-800 dark:text-blue-200 shadow-sm"
          title={userTitle || 'Logged in user'}
        >
          {userInitials}
        </div>
      ) : (
        <div
          className="h-9 w-9 rounded-full bg-surface border border-border flex items-center justify-center text-text-muted shadow-sm"
          title="Guest"
        >
          <User className="h-4 w-4 opacity-60" />
        </div>
      )}
    </div>
  </div>
);
