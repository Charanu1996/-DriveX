import React, { useState } from 'react';
import { Star, MoreVertical, Download, Trash2, Edit3, Eye, Info, UserPlus } from 'lucide-react';
import { DriveFile } from '../../types/file';
import { FileTypeIcon } from '../common/FileTypeIcon';

interface FileCardProps {
  file: DriveFile;
  onDownload?: (file: DriveFile) => void;
  onRename?: (file: DriveFile) => void;
  onDelete?: (file: DriveFile) => void;
  onToggleStar?: (fileId: string) => void;
  onPreview?: (file: DriveFile) => void;
  onViewDetails?: (file: DriveFile) => void;
  onShare?: (file: DriveFile) => void;
}

export const FileCard: React.FC<FileCardProps> = ({
  file,
  onDownload,
  onRename,
  onDelete,
  onToggleStar,
  onPreview,
  onViewDetails,
  onShare,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const isStarred = file.isStarred ?? (file as any).starred ?? false;
  const role = (file as any).role as 'owner' | 'editor' | 'viewer' | undefined;
  const isViewer = role === 'viewer';
  const isOwner = !role || role === 'owner';

  return (
    <div 
      className="group relative rounded-2xl bg-white/95 border border-slate-200/80 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-500/8 hover:-translate-y-1 active:translate-y-0 transition-all duration-200 flex flex-col overflow-hidden select-none cursor-pointer backdrop-blur-xs drivex-card-3d"
      onMouseLeave={() => setMenuOpen(false)}
      onClick={() => onPreview && onPreview(file)}
      onDoubleClick={() => onPreview ? onPreview(file) : (onDownload && onDownload(file))}
    >
      {/* File Preview Area / Header */}
      <div className="h-32 bg-slate-50/70 border-b border-slate-100 flex items-center justify-center p-4 relative group-hover:bg-blue-50/30 transition-colors">
        <FileTypeIcon extension={file.extension} size={36} className="shadow-xs" />

        {/* Role Badge (if shared) */}
        {role && (
          <span
            className={`absolute top-2.5 left-3 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shadow-2xs ${
              role === 'viewer'
                ? 'bg-slate-200/90 text-slate-700'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {role}
          </span>
        )}

        {/* Star Action */}
        {onToggleStar && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar(file.id);
            }}
            className={`absolute top-2.5 right-2.5 p-1.5 rounded-lg transition-colors ${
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

        {/* Extension Badge */}
        <span className="absolute bottom-2.5 left-3 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-500 shadow-2xs">
          {file.extension}
        </span>
      </div>

      {/* File Info Area */}
      <div className="p-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h4 
            className="text-sm font-semibold text-slate-800 truncate group-hover:text-blue-600 transition-colors"
            title={file.name}
          >
            {file.name}
          </h4>
          <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
            <span>{file.formattedSize}</span>
            <span>•</span>
            <span className="truncate">
              {(file as any).owner?.name || new Date(file.updatedAt || file.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* 3-dots Context Menu */}
        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            title="File actions"
            aria-label="File actions"
          >
            <MoreVertical size={16} />
          </button>

          {menuOpen && (
            <div 
              className="absolute right-0 bottom-full mb-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs text-slate-700 font-medium animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              {onPreview && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onPreview(file);
                  }}
                >
                  <Eye size={14} className="text-slate-400" />
                  <span>Preview</span>
                </button>
              )}

              {onShare && isOwner && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer text-blue-600 font-semibold"
                  onClick={() => {
                    setMenuOpen(false);
                    onShare(file);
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
                    onViewDetails(file);
                  }}
                >
                  <Info size={14} className="text-slate-400" />
                  <span>File details</span>
                </button>
              )}

              {onToggleStar && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleStar(file.id);
                  }}
                >
                  <Star size={14} className={isStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'} />
                  <span>{isStarred ? 'Unstar' : 'Add to starred'}</span>
                </button>
              )}

              {onDownload && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onDownload(file);
                  }}
                >
                  <Download size={14} className="text-slate-400" />
                  <span>Download</span>
                </button>
              )}

              {/* Viewers cannot rename */}
              {onRename && !isViewer && (
                <button 
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false);
                    onRename(file);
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
                      onDelete(file);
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
