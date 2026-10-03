import React, { useState } from 'react';
import { 
  HardDrive, 
  Users,
  Clock, 
  Star, 
  Trash2, 
  Database, 
  Plus, 
  FolderPlus, 
  Upload, 
  ChevronRight
} from 'lucide-react';
import { NavCategory, StorageInfo } from '../../types/drive';
import { StorageCard } from '../common/StorageCard';

interface SidebarProps {
  currentCategory: NavCategory;
  onSelectCategory: (category: NavCategory) => void;
  storage: StorageInfo;
  onOpenNewFolder: () => void;
  onOpenUpload: () => void;
  starredCount: number;
  className?: string;
  onCloseMobileDrawer?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentCategory,
  onSelectCategory,
  storage,
  onOpenNewFolder,
  onOpenUpload,
  starredCount,
  className = '',
  onCloseMobileDrawer,
}) => {
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  const navItems: { id: NavCategory; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'my-drive',
      label: 'My Drive',
      icon: <HardDrive size={18} strokeWidth={2} />,
    },
    {
      id: 'shared-with-me',
      label: 'Shared with me',
      icon: <Users size={18} strokeWidth={2} />,
    },
    {
      id: 'recent',
      label: 'Recent',
      icon: <Clock size={18} strokeWidth={2} />,
    },
    {
      id: 'starred',
      label: 'Starred',
      icon: <Star size={18} strokeWidth={2} />,
      badge: starredCount > 0 ? starredCount : undefined,
    },
    {
      id: 'trash',
      label: 'Trash',
      icon: <Trash2 size={18} strokeWidth={2} />,
    },
    {
      id: 'storage',
      label: 'Storage',
      icon: <Database size={18} strokeWidth={2} />,
    },
  ];

  const handleNavClick = (id: NavCategory) => {
    onSelectCategory(id);
    if (onCloseMobileDrawer) {
      onCloseMobileDrawer();
    }
  };

  return (
    <aside className={`flex flex-col h-full bg-slate-50/70 border-r border-slate-200/80 p-4 select-none ${className}`}>
      {/* Brand Header */}
      <div className="flex items-center px-2 py-1 mb-5">
        <img
          src="/drivex-logo.png"
          alt="DriveX - Your Files, Anywhere"
          className="h-12 sm:h-14 w-auto max-w-[180px] object-contain drop-shadow-xs"
        />
      </div>

      {/* Prominent "+ New" Action Button */}
      <div className="relative mb-6 px-1">
        <button
          type="button"
          onClick={() => setNewMenuOpen(!newMenuOpen)}
          className="w-full flex items-center justify-between px-4 py-3.5 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer group drivex-card-3d"
          aria-expanded={newMenuOpen}
        >
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-xl bg-blue-600 group-hover:bg-blue-700 text-white flex items-center justify-center transition-colors shadow-xs">
              <Plus size={18} strokeWidth={2.5} />
            </div>
            <span>New</span>
          </div>
          <ChevronRight size={16} className={`text-slate-400 transition-transform ${newMenuOpen ? 'rotate-90' : ''}`} />
        </button>

        {/* Dropdown Menu for New */}
        {newMenuOpen && (
          <div 
            className="absolute left-1 right-1 top-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 py-2 text-xs font-semibold text-slate-700 animate-in fade-in zoom-in-95 duration-150"
            onMouseLeave={() => setNewMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => {
                onOpenNewFolder();
                setNewMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/60 hover:text-blue-700 transition-colors text-left"
            >
              <FolderPlus size={16} className="text-blue-600" />
              <span>New folder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenUpload();
                setNewMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/60 hover:text-blue-700 transition-colors text-left"
            >
              <Upload size={16} className="text-blue-600" />
              <span>File upload</span>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="space-y-1.5 flex-1 px-1">
        {navItems.map((item) => {
          const isActive = currentCategory === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-700'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Storage Card at Bottom */}
      <div className="mt-auto pt-4">
        <StorageCard storage={storage} />
      </div>
    </aside>
  );
};
