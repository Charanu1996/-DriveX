import React, { useState } from 'react';
import { Folder, Star, MoreVertical, Trash2, Edit3, FolderOpen, Info, UserPlus } from 'lucide-react';
import { DriveFolder } from '../../types/file';

interface FolderCardProps {
  folder: DriveFolder;
  onOpen?: (folderId: string, folderName: string) => void;
  onToggleStar?: (folderId: string) => void;
  onRename?: (folder: DriveFolder) => void;
  onDelete?: (folder: DriveFolder) => void;
  onViewDetails?: (folder: DriveFolder) => void;
  onShare?: (folder: DriveFolder) => void;
}

export const FolderCard: React.FC<FolderCardProps> = ({
  folder,
  onOpen,
  onToggleStar,
  onRename,
  onDelete,
  onViewDetails,
  onShare,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const isStarred = folder.isStarred ?? (folder as any).starred ?? false;
  const role = (folder as any).role as 'owner' | 'editor' | 'viewer' | undefined;
  const isViewer = role === 'viewer';
  const isOwner = !role || role === 'owner';

  return (
    <div 
      onClick={() => onOpen && onOpen(folder.id, folder.name)}
      className="group relative p-3.5 rounded-2xl bg-white/95 border border-slate-200/80 hover:border-blue-400 hover:shadow-lg hover:shadow-blue-500/5 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-between select-none cursor-pointer backdrop-blur-xs drivex-card-3d"
      onMouseLeave={() => setMenuOpen(false)}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Folder Icon */}
        <div 
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
          style={{ 
            backgroundColor: `${folder.color || '#3b82f6'}15`, 
            color: folder.color || '#3b82f6' 
          }}
        >
          <Folder size={22} fill="currentColor" fillOpacity={0.25} />
        </div>

        {/* Folder Metadata */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h4 className="text-sm font-semibold text-slate-800 truncate group-hover:text-blue-600 transition-colors">
              {folder.name}
            </h4>
            {role && (
              <span
                className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-md shrink-0 ${
                  role === 'viewer'
                    ? 'bg-slate-100 text-slate-600 border border-slate-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {role}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {folder.itemCount} {folder.itemCount === 1 ? 'item' : 'items'}
            {(folder as any).owner?.name && ` • ${(folder as any).owner.name}`}
          </p>
        </div>
      </div>

      {/* Actions (Star & Menu) */}
      <div className="flex items-center gap-1 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
        {onToggleStar && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar(folder.id);
            }}
            className={`p-1.5 rounded-lg transition-colors ${
              isStarred 
                ? 'text-amber-400 hover:text-amber-500' 
                : 'text-slate-300 hover:text-slate-500 opacity-0 group-hover:opacity-100 focus:opacity-100'
            }`}
            title={isStarred ? 'Remove from starred' : 'Add to starred'}
            aria-label={isStarred ? 'Starred' : 'Unstarred'}
          >
            <Star size={16} fill={isStarred ? 'currentColor' : 'none'} />
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            title="Folder actions"
            aria-label="Folder actions"
          >
            <MoreVertical size={16} />
          </button>

          {/* Context Dropdown */}
          {menuOpen && (
            <div 
              className="absolute right-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs text-slate-700 font-medium animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                type="button"
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                onClick={() => {
                  setMenuOpen(false);
                  onOpen && onOpen(folder.id, folder.name);
                }}
              >
                <FolderOpen size={14} className="text-slate-400" />
                <span>Open folder</span>
              </button>

              {onShare && isOwner && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer text-blue-600 font-semibold"
                  onClick={() => {
                    setMenuOpen(false);
                    onShare(folder);
                  }}
                >
                  <UserPlus size={14} />
                  <span>Share</span>
                </button>
              )}

              {onViewDetails && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onViewDetails(folder);
                  }}
                >
                  <Info size={14} className="text-slate-400" />
                  <span>Folder details</span>
                </button>
              )}

              {onToggleStar && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleStar(folder.id);
                  }}
                >
                  <Star size={14} className={isStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'} />
                  <span>{isStarred ? 'Unstar' : 'Add to starred'}</span>
                </button>
              )}

              {/* Viewers cannot rename */}
              {onRename && !isViewer && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onRename(folder);
                  }}
                >
                  <Edit3 size={14} className="text-slate-400" />
                  <span>Rename</span>
                </button>
              )}

              {/* Only owner can delete */}
              {onDelete && isOwner && (
                <>
                  <hr className="my-1 border-slate-100" />
                  <button 
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-rose-50 text-rose-600 text-left cursor-pointer"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(folder);
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
