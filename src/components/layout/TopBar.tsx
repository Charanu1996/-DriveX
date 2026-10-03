import React, { useState } from 'react';
import { 
  Menu, 
  HelpCircle, 
  Settings, 
  Check, 
  LogOut,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { SearchBar } from '../navigation/SearchBar';
import { useAuth } from '../../context/AuthContext';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onToggleMobileSidebar: () => void;
  onOpenAIAssistant?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onToggleMobileSidebar,
  onOpenAIAssistant,
}) => {
  const { user, logout } = useAuth();
  const displayName = user?.name || 'User';
  const displayEmail = user?.email || '';
  const avatarInitial = (displayName.trim().charAt(0) || 'U').toUpperCase();

  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Mobile Menu & Mobile Brand */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 lg:hidden transition-colors"
          aria-label="Toggle navigation menu"
        >
          <Menu size={20} />
        </button>

        {/* Mobile/Tablet Brand Display */}
        <div className="flex items-center gap-2 lg:hidden">
          <img
            src="/drivex-icon.png"
            alt="DriveX"
            className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
          />
          <span className="font-bold text-slate-900 text-lg tracking-tight">
            Drive<span className="text-blue-600">X</span>
          </span>
        </div>
      </div>

      {/* Center: Search Bar */}
      <div className="flex-1 max-w-2xl mx-auto">
        <SearchBar value={searchQuery} onChange={onSearchChange} />
      </div>

      {/* Right: Actions & User Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2 relative">
        {/* AI Assistant Button */}
        {onOpenAIAssistant && (
          <button
            type="button"
            onClick={onOpenAIAssistant}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer group"
            title="Ask DriveX AI Assistant"
            aria-label="Open AI Document Assistant"
          >
            <Sparkles size={15} className="text-blue-600 group-hover:rotate-12 transition-transform" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>
        )}

        {/* Help Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setHelpOpen(!helpOpen);
              setSettingsOpen(false);
              setProfileOpen(false);
            }}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
            title="DriveX Help"
            aria-label="Help"
          >
            <HelpCircle size={20} />
          </button>

          {/* Help Popover */}
          {helpOpen && (
            <div 
              className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 p-4 text-xs animate-in fade-in zoom-in-95 duration-150"
              onMouseLeave={() => setHelpOpen(false)}
            >
              <div className="flex items-center gap-2 mb-2 font-bold text-slate-800 text-sm">
                <HelpCircle size={16} className="text-blue-600" />
                <span>DriveX Assistant Help</span>
              </div>
              <p className="text-slate-500 leading-relaxed mb-3">
                DriveX is your unified cloud workspace. Use the search bar, sort items, toggle grid/list view, or create folders.
              </p>
              <div className="space-y-1.5 border-t border-slate-100 pt-2 font-medium text-slate-600">
                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span>Keyboard Shortcuts</span>
                  <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px]">Ctrl + K</kbd>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span>Stage</span>
                  <span className="text-blue-600 font-bold">1: UI Foundation</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Settings Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(!settingsOpen);
              setHelpOpen(false);
              setProfileOpen(false);
            }}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={20} />
          </button>

          {/* Settings Popover */}
          {settingsOpen && (
            <div 
              className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 p-4 text-xs animate-in fade-in zoom-in-95 duration-150"
              onMouseLeave={() => setSettingsOpen(false)}
            >
              <div className="flex items-center gap-2 mb-3 font-bold text-slate-800 text-sm">
                <Settings size={16} className="text-blue-600" />
                <span>Preferences</span>
              </div>
              <div className="space-y-3 text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Density</span>
                  <span className="font-semibold text-slate-800">Comfortable</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Offline cache</span>
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <Check size={13} /> Active
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Theme</span>
                  <span className="font-semibold text-slate-800">System Light</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar */}
        <div className="relative ml-1">
          <button
            type="button"
            onClick={() => {
              setProfileOpen(!profileOpen);
              setHelpOpen(false);
              setSettingsOpen(false);
            }}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="User Profile"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              {avatarInitial}
            </div>
          </button>

          {/* Profile Dropdown */}
          {profileOpen && (
            <div 
              className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 p-4 text-xs animate-in fade-in zoom-in-95 duration-150"
              onMouseLeave={() => setProfileOpen(false)}
            >
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-xs">
                  {avatarInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-800 truncate">{displayName}</p>
                  <p className="text-slate-400 text-[11px] truncate">{displayEmail}</p>
                </div>
              </div>

              <div className="py-2 space-y-1 font-medium text-slate-600">
                <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-slate-500">
                  <ShieldCheck size={14} className="text-blue-600" />
                  <span>DriveX Personal (Active)</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition-colors text-left cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
