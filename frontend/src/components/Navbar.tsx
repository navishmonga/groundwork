import React from 'react';
import { useAuth } from '../lib/AuthContext';
import { 
  FileText, 
  MessageSquare, 
  BarChart3, 
  Activity, 
  LogOut, 
  Layers, 
  ShieldCheck, 
  UserCheck 
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'documents' | 'chat' | 'eval' | 'logs';
  setActiveTab: (tab: 'documents' | 'chat' | 'eval' | 'logs') => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, onOpenAuth }) => {
  const { user, workspace, logout, isAuthenticated } = useAuth();

  return (
    <header className="border-b border-border-subtle-dark bg-bg-dark sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
      {/* Top Utility Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between text-xs text-text-on-dark-muted border-b border-border-subtle-dark/40">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-accent-lime animate-pulse"></span>
          <span>Knowledge Base: <strong className="text-text-on-dark font-medium">Connected & Synced</strong></span>
          <span className="text-border-subtle-dark">|</span>
          <span>AI Assistant: <strong className="text-text-on-dark font-medium">Ready</strong></span>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-accent-lime" />
            <span>100% Fact-Checked Answers</span>
          </span>
        </div>
      </div>

      {/* Main Nav */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('documents')}>
          <div className="w-9 h-9 rounded-xl bg-accent-lime flex items-center justify-center text-bg-dark font-black text-lg shadow-sm">
            G
          </div>
          <div>
            <div className="font-heading font-bold text-lg tracking-tight text-text-on-dark flex items-center gap-2">
              GROUNDWORK
              <span className="text-[10px] uppercase font-semibold tracking-wider bg-bg-dark-alt text-accent-lime px-2 py-0.5 rounded-full border border-border-subtle-dark">
                AI ASSISTANT
              </span>
            </div>
            <div className="text-[11px] text-text-on-dark-muted -mt-1">Intelligent Document Assistant</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-bg-dark-alt/60 p-1 rounded-full border border-border-subtle-dark">
          <button
            onClick={() => setActiveTab('documents')}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'documents'
                ? 'bg-accent-lime text-bg-dark shadow-sm'
                : 'text-text-on-dark-muted hover:text-text-on-dark hover:bg-bg-dark-alt'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Documents</span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'chat'
                ? 'bg-accent-lime text-bg-dark shadow-sm'
                : 'text-text-on-dark-muted hover:text-text-on-dark hover:bg-bg-dark-alt'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Ask Assistant</span>
          </button>

          <button
            onClick={() => setActiveTab('eval')}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'eval'
                ? 'bg-accent-lime text-bg-dark shadow-sm'
                : 'text-text-on-dark-muted hover:text-text-on-dark hover:bg-bg-dark-alt'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Accuracy Insights</span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'logs'
                ? 'bg-accent-lime text-bg-dark shadow-sm'
                : 'text-text-on-dark-muted hover:text-text-on-dark hover:bg-bg-dark-alt'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Activity & Health</span>
          </button>
        </nav>

        {/* Workspace & User Controls */}
        <div className="flex items-center gap-3">
          {workspace && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-bg-dark-alt border border-border-subtle-dark text-xs">
              <Layers className="w-3.5 h-3.5 text-accent-lime" />
              <span className="text-text-on-dark font-medium max-w-[140px] truncate">{workspace.name}</span>
              <span className="text-[10px] text-accent-lime font-bold uppercase px-1.5 py-0.2 bg-bg-dark rounded-full">
                {workspace.role}
              </span>
            </div>
          )}

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-bg-dark-alt border border-border-subtle-dark text-xs">
                <UserCheck className="w-3.5 h-3.5 text-text-on-dark-muted" />
                <span className="text-text-on-dark font-medium">{user.name}</span>
              </div>
              <button
                onClick={logout}
                title="Log out"
                className="p-2 rounded-full text-text-on-dark-muted hover:text-status-warning hover:bg-bg-dark-alt transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-5 py-2 rounded-full bg-accent-lime text-bg-dark font-bold text-xs hover:bg-[#c2eb5e] transition-colors"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
