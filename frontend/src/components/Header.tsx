import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { 
  Search, 
  Bell, 
  ChevronDown, 
  Menu,
  Sparkles,
  Layers,
  Calendar,
  CheckCircle2,
  LogIn,
  LogOut
} from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle: string;
  onOpenMobileMenu: () => void;
  onOpenAuth: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onOpenMobileMenu,
  onOpenAuth,
}) => {
  const { user, workspace, isAuthenticated, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('Today');
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setIsProfileDropdownOpen(false);
      setIsFilterDropdownOpen(false);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Formatted current date
  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  return (
    <header className="w-full pt-6 pb-4 px-4 sm:px-8 space-y-6">
      {/* Top Controls Row */}
      <div className="flex items-center justify-between gap-4">
        {/* Mobile menu button & User profile badge */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-full bg-white border border-border-light text-text-main shadow-sm hover:bg-gray-50"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* User Profile or Sign In Button */}
          {!isAuthenticated ? (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 bg-text-main hover:bg-black text-white font-heading font-bold text-xs py-2 px-4 rounded-full transition-all shadow-card-soft active:scale-95"
            >
              <LogIn className="w-3.5 h-3.5 text-accent-lime stroke-[2.5]" />
              <span>Sign In</span>
            </button>
          ) : (
            <div 
              onClick={(e) => {
                e.stopPropagation();
                setIsProfileDropdownOpen(!isProfileDropdownOpen);
                setIsFilterDropdownOpen(false);
              }}
              className="flex items-center gap-3 bg-white hover:bg-gray-50/80 transition-colors py-1.5 px-3 rounded-full border border-border-light shadow-card-soft cursor-pointer relative"
            >
              {/* Avatar */}
              <div className="relative">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-accent-lavender via-accent-lime to-emerald-400 p-0.5 shadow-sm">
                  <div className="w-full h-full rounded-full bg-text-main flex items-center justify-center text-white font-bold text-xs">
                    {user?.name ? user.name.slice(0, 2).toUpperCase() : 'U'}
                  </div>
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-accent-lime rounded-full ring-2 ring-white"></span>
              </div>

              {/* Name and role */}
              <div className="text-left hidden sm:block">
                <div className="text-xs font-bold text-text-main flex items-center gap-1 leading-tight">
                  {user?.name || 'User'}
                  <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
                </div>
                <div className="text-[11px] text-text-muted leading-tight">
                  {user?.email || ''}
                </div>
              </div>

              {isProfileDropdownOpen && (
                <div 
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full left-0 mt-2 w-48 bg-white rounded-2xl border border-border-light shadow-card-hover p-2 z-50 animate-fade-in"
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-status-warning hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Header Controls (Search, Bell, Date, Filter Pill) */}
        <div className="flex items-center gap-3">
          {/* Search Pill */}
          <div className="relative hidden md:flex items-center">
            <Search className="w-4 h-4 text-text-muted absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="bg-white text-text-main text-xs font-medium placeholder:text-text-muted pl-10 pr-4 py-2.5 rounded-full border border-border-light shadow-card-soft focus:outline-none focus:ring-2 focus:ring-accent-lime focus:border-transparent w-48 lg:w-64 transition-all"
            />
          </div>

          {/* Notification Bell with Badge */}
          <button 
            className="relative p-2.5 rounded-full bg-white border border-border-light text-text-main shadow-card-soft hover:bg-gray-50 transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4 text-text-main" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-lime ring-2 ring-white"></span>
          </button>

          {/* Date Label */}
          <div className="hidden xl:flex items-center gap-1.5 text-xs font-medium text-text-muted px-2">
            <Calendar className="w-3.5 h-3.5 text-text-muted" />
            <span>{todayFormatted}</span>
          </div>

          {/* Filter Dropdown Pill */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsFilterDropdownOpen(!isFilterDropdownOpen);
                setIsProfileDropdownOpen(false);
              }}
              className="flex items-center gap-2 bg-white hover:bg-gray-50 py-2 px-4 rounded-full border border-border-light shadow-card-soft text-xs font-bold text-text-main transition-colors"
            >
              <span>{filterPeriod}</span>
              <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
            </button>

            {isFilterDropdownOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-2 w-36 bg-white rounded-2xl shadow-xl border border-border-light py-1.5 z-30 animate-fade-in"
              >
                {['Today', 'This Week', 'Monthly', 'All Time'].map((option) => (
                  <button
                    key={option}
                    onClick={() => {
                      setFilterPeriod(option);
                      setIsFilterDropdownOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-medium transition-colors ${
                      filterPeriod === option
                        ? 'bg-accent-lime/20 text-text-main font-bold'
                        : 'text-text-muted hover:bg-gray-50 hover:text-text-main'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Page Headline matching 'Health Overview' */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="text-3xl sm:text-4xl font-heading font-extrabold text-text-main tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1 font-medium">
            {subtitle}
          </p>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border border-border-light shadow-card-soft text-xs text-text-muted self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-accent-lime animate-pulse"></span>
          <span className="font-semibold text-text-main">AI Search Engine:</span>
          <span className="text-emerald-600 font-bold">Ready</span>
        </div>
      </div>
    </header>
  );
};
