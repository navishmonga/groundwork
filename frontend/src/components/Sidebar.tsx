import React from 'react';
import { useAuth } from '../lib/AuthContext';
import { 
  LayoutDashboard, 
  FileText, 
  MessageSquare, 
  BarChart3, 
  Activity, 
  Rocket, 
  ArrowUpRight,
  LogOut,
  Sparkles,
  Zap,
  Layers
} from 'lucide-react';

interface SidebarProps {
  activeTab: 'overview' | 'documents' | 'chat' | 'eval' | 'logs';
  setActiveTab: (tab: 'overview' | 'documents' | 'chat' | 'eval' | 'logs') => void;
  docCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenAuth: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  docCount,
  isOpenMobile,
  onCloseMobile,
  onOpenAuth,
}) => {
  const { user, workspace, logout, isAuthenticated } = useAuth();

  const navItems = [
    {
      id: 'overview' as const,
      label: 'Overview',
      icon: LayoutDashboard,
      badge: 'PRO',
      badgeColor: 'bg-accent-lime text-text-main',
    },
    {
      id: 'documents' as const,
      label: 'Documents',
      icon: FileText,
      badge: docCount > 0 ? `${docCount}` : undefined,
      badgeColor: 'bg-accent-lime text-text-main',
    },
    {
      id: 'chat' as const,
      label: 'Ask Assistant',
      icon: MessageSquare,
      badge: undefined,
    },
    {
      id: 'eval' as const,
      label: 'Accuracy Insights',
      icon: BarChart3,
      badge: '100%',
      badgeColor: 'bg-accent-lavender text-text-main',
    },
    {
      id: 'logs' as const,
      label: 'Activity & Health',
      icon: Activity,
      badge: 'LIVE',
      badgeColor: 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30',
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-64 bg-bg-sidebar text-text-light flex flex-col justify-between p-5 z-50 transition-transform duration-300 ease-in-out border-r border-border-dark overflow-y-auto dark-scroll ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col gap-8">
          {/* Logo matching 'flux' in reference screenshot */}
          <div className="flex items-center justify-between pt-1">
            <div 
              className="flex items-center gap-3 cursor-pointer group"
              onClick={() => setActiveTab('overview')}
            >
              {/* Custom modern geometric mark */}
              <div className="relative w-8 h-8 flex items-center justify-center">
                <div className="absolute w-4 h-4 bg-accent-lime rounded-full -top-0.5 -left-0.5 transition-transform group-hover:scale-110"></div>
                <div className="absolute w-4 h-4 bg-accent-lavender rounded-full -bottom-0.5 -right-0.5 opacity-90 transition-transform group-hover:scale-110"></div>
                <div className="absolute w-3.5 h-3.5 bg-white rounded-full -top-0.5 -right-0.5 mix-blend-screen"></div>
                <div className="absolute w-3 h-3 bg-text-main rounded-full -bottom-0.5 -left-0.5"></div>
              </div>
              <span className="font-heading font-extrabold text-2xl tracking-tight text-white flex items-center gap-1">
                groundwork
                <span className="w-1.5 h-1.5 rounded-full bg-accent-lime inline-block"></span>
              </span>
            </div>

            {/* Mobile Close Button */}
            <button 
              onClick={onCloseMobile}
              className="lg:hidden text-text-light-muted hover:text-white p-1"
            >
              ✕
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-full text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-white text-text-main shadow-pill-active font-bold'
                      : 'text-text-light-muted hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-text-main stroke-[2.2]' : 'text-text-light-muted'}`} />
                    <span>{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full tracking-wide ${
                        isActive
                          ? item.badgeColor || 'bg-accent-lime text-text-main'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Pro Upgrade Card (Exactly from reference image) */}
        <div className="flex flex-col gap-3.5 mt-auto pt-4">
          <div className="relative overflow-hidden bg-accent-lime text-text-main rounded-[24px] p-5 shadow-lg group">
            {/* Background decorative circles */}
            <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/25 blur-md pointer-events-none"></div>
            <div className="absolute -bottom-6 -left-6 w-20 h-20 rounded-full bg-accent-lavender/30 blur-sm pointer-events-none"></div>

            <div className="relative z-10 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-text-main text-white px-2.5 py-0.5 rounded-full shadow-sm">
                  SMART ASSISTANT
                </span>
                <Sparkles className="w-4 h-4 text-text-main/70" />
              </div>

              <div>
                <h4 className="font-heading font-extrabold text-sm sm:text-base leading-tight text-text-main">
                  Document AI
                </h4>
                <p className="text-xs text-text-main/80 font-medium leading-relaxed mt-1">
                  Answers grounded strictly in your uploaded knowledge base.
                </p>
              </div>

              {/* Graphic Rocket element */}
              <div className="py-1.5 flex items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-text-main text-accent-lime flex items-center justify-center shadow-md transform -rotate-12 group-hover:rotate-0 transition-transform duration-300">
                  <Rocket className="w-6 h-6 stroke-[2.2]" />
                </div>
              </div>

              <button
                onClick={() => setActiveTab('chat')}
                className="w-full mt-0.5 bg-text-main text-white hover:bg-black font-heading font-bold text-xs py-2.5 px-4 rounded-full transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <span>Ask a Question</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-accent-lime" />
              </button>
            </div>
          </div>

          {/* User profile / Logout snippet */}
          <div className="pt-2 border-t border-border-dark flex items-center justify-between text-xs text-text-light-muted">
            <div className="flex items-center gap-2 truncate">
              <div className="w-6 h-6 rounded-full bg-accent-lavender text-text-main font-bold flex items-center justify-center text-[10px]">
                {user ? user.name.charAt(0).toUpperCase() : 'G'}
              </div>
              <span className="truncate font-medium text-white">
                {user ? user.name : 'Guest User'}
              </span>
            </div>

            {isAuthenticated ? (
              <button
                onClick={logout}
                title="Sign out"
                className="text-text-light-muted hover:text-status-warning transition-colors p-1"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="text-accent-lime hover:underline font-bold text-[11px]"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
