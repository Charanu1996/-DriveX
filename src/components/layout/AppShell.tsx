import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { NavCategory, StorageInfo } from '../../types/drive';

interface AppShellProps {
  currentCategory: NavCategory;
  onSelectCategory: (category: NavCategory) => void;
  storage: StorageInfo;
  starredCount: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenNewFolder: () => void;
  onOpenUpload: () => void;
  onOpenAIAssistant?: () => void;
  rightPanel?: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentCategory,
  onSelectCategory,
  storage,
  starredCount,
  searchQuery,
  onSearchChange,
  onOpenNewFolder,
  onOpenUpload,
  onOpenAIAssistant,
  rightPanel,
  children,
}) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans text-slate-800">
      {/* Desktop Sidebar (visible on lg screens and up) */}
      <div className="hidden lg:block w-64 shrink-0 h-full">
        <Sidebar
          currentCategory={currentCategory}
          onSelectCategory={onSelectCategory}
          storage={storage}
          starredCount={starredCount}
          onOpenNewFolder={onOpenNewFolder}
          onOpenUpload={onOpenUpload}
        />
      </div>

      {/* Mobile Sidebar Overlay Drawer (visible on < lg when opened) */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setMobileSidebarOpen(false)}
          />

          {/* Drawer content */}
          <div className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl z-10 flex flex-col animate-in slide-in-from-left duration-200">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 z-20"
              aria-label="Close sidebar"
            >
              <X size={20} />
            </button>

            <Sidebar
              currentCategory={currentCategory}
              onSelectCategory={onSelectCategory}
              storage={storage}
              starredCount={starredCount}
              onOpenNewFolder={() => {
                setMobileSidebarOpen(false);
                onOpenNewFolder();
              }}
              onOpenUpload={() => {
                setMobileSidebarOpen(false);
                onOpenUpload();
              }}
              onCloseMobileDrawer={() => setMobileSidebarOpen(false)}
              className="border-none"
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* Top Navigation */}
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenAIAssistant={onOpenAIAssistant}
        />

        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Scrollable Viewport */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
            <div className="max-w-7xl mx-auto space-y-6">
              {children}
            </div>
          </main>

          {/* Right Panel (e.g. Details) */}
          {rightPanel}
        </div>
      </div>
    </div>
  );
};
