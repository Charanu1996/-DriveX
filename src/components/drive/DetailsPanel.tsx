import React, { useState } from 'react';
import { 
  X, 
  Folder, 
  Star, 
  Download, 
  Eye, 
  Trash2, 
  Edit3, 
  Calendar, 
  HardDrive, 
  FileCode, 
  Clock, 
  UserPlus, 
  Users, 
  ShieldCheck, 
  User,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { DriveFile, DriveFolder } from '../../types/file';
import { FileTypeIcon } from '../common/FileTypeIcon';
import { formatFullDateTime, formatRelativeDate } from '../../utils/dateUtils';
import { indexFileAI } from '../../api/aiApi';

interface DetailsPanelProps {
  item: DriveFile | DriveFolder | null;
  type: 'file' | 'folder' | null;
  isOpen: boolean;
  onClose: () => void;
  onDownloadFile?: (file: DriveFile) => void;
  onPreviewFile?: (file: DriveFile) => void;
  onOpenFolder?: (folderId: string, folderName: string) => void;
  onRename?: (item: DriveFile | DriveFolder, type: 'file' | 'folder') => void;
  onDelete?: (item: DriveFile | DriveFolder, type: 'file' | 'folder') => void;
  onToggleStar?: (id: string, type: 'file' | 'folder') => void;
  onShare?: (item: DriveFile | DriveFolder, type: 'file' | 'folder') => void;
  onAskAI?: (file: DriveFile) => void;
}

export const DetailsPanel: React.FC<DetailsPanelProps> = ({
  item,
  type,
  isOpen,
  onClose,
  onDownloadFile,
  onPreviewFile,
  onOpenFolder,
  onRename,
  onDelete,
  onToggleStar,
  onShare,
  onAskAI,
}) => {
  const [reindexing, setReindexing] = useState(false);
  const [localStatus, setLocalStatus] = useState<string | null>(null);

  if (!isOpen || !item || !type) return null;

  const isFolder = type === 'folder';
  const folder = isFolder ? (item as DriveFolder) : null;
  const file = !isFolder ? (item as DriveFile) : null;

  const isStarred = item.isStarred ?? (item as any).starred ?? false;
  const role = (item as any).role as 'owner' | 'editor' | 'viewer' | undefined;
  const isViewer = role === 'viewer';
  const isOwner = !role || role === 'owner';
  const ownerInfo = (item as any).owner as { name: string; email: string } | undefined;

  const handleReindex = async () => {
    if (!file) return;
    setReindexing(true);
    try {
      const res = await indexFileAI(file.id);
      setLocalStatus(res.aiStatus);
    } catch (err: any) {
      setLocalStatus('failed');
    } finally {
      setReindexing(false);
    }
  };

  return (
    <aside className="w-80 sm:w-96 bg-white border-l border-slate-200/80 h-full flex flex-col shadow-lg z-30 animate-in slide-in-from-right duration-200 shrink-0">
      {/* Panel Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80">
        <h3 className="text-sm font-bold text-slate-800">
          {isFolder ? 'Folder Details' : 'File Details'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          aria-label="Close details"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Preview / Icon Card */}
        <div className="w-full h-36 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col items-center justify-center p-4 relative group">
          {isFolder ? (
            <div 
              className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: `${folder?.color || '#3b82f6'}15`, color: folder?.color || '#3b82f6' }}
            >
              <Folder size={36} fill="currentColor" fillOpacity={0.25} />
            </div>
          ) : (
            <FileTypeIcon extension={file!.extension} size={44} />
          )}

          {/* Star toggle */}
          {onToggleStar && (
            <button
              type="button"
              onClick={() => onToggleStar(item.id, type)}
              className={`absolute top-3 right-3 p-1.5 rounded-xl transition-colors ${
                isStarred 
                  ? 'text-amber-400 hover:text-amber-500 bg-amber-50' 
                  : 'text-slate-300 hover:text-slate-500 hover:bg-white'
              }`}
              title={isStarred ? 'Remove from starred' : 'Add to starred'}
            >
              <Star size={16} fill={isStarred ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        {/* Title */}
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-base font-bold text-slate-900 break-words flex-1">
              {item.name}
            </h4>
            {role && (
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shrink-0 ${
                  role === 'viewer'
                    ? 'bg-slate-100 text-slate-600 border border-slate-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {role}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1 capitalize">
            {isFolder ? 'Folder' : `${file?.extension.toUpperCase()} File`}
          </p>
        </div>

        {/* Quick Action Button Strip */}
        <div className="flex items-center gap-2">
          {!isFolder && file && onPreviewFile && (
            <button
              type="button"
              onClick={() => onPreviewFile(file)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <Eye size={14} />
              <span>Preview</span>
            </button>
          )}

          {!isFolder && file && onDownloadFile && (
            <button
              type="button"
              onClick={() => onDownloadFile(file)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>Download</span>
            </button>
          )}

          {isFolder && folder && onOpenFolder && (
            <button
              type="button"
              onClick={() => onOpenFolder(folder.id, folder.name)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <Folder size={14} />
              <span>Open</span>
            </button>
          )}

          {!isFolder && file && onAskAI && (
            <button
              type="button"
              onClick={() => onAskAI(file)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200/80 text-blue-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer group"
              title="Ask Drive X AI about this document"
            >
              <Sparkles size={14} className="text-blue-600 group-hover:rotate-12 transition-transform" />
              <span>Drive X AI</span>
            </button>
          )}

          {onShare && isOwner && (
            <button
              type="button"
              onClick={() => onShare(item, type)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <UserPlus size={14} />
              <span>Share</span>
            </button>
          )}
        </div>

        {/* Access & Permissions Section */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Users size={13} />
            <span>Who has access</span>
          </h5>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <User size={13} className="text-slate-400" />
                Owner
              </span>
              <span className="font-semibold text-slate-800">
                {ownerInfo?.name || (isOwner ? 'You' : 'DriveX User')}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-slate-400" />
                Your Role
              </span>
              <span className="font-semibold capitalize text-slate-800">
                {role || 'Owner'}
              </span>
            </div>
          </div>
        </div>

        {/* Metadata Details List */}
        <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
          <h5 className="font-bold uppercase tracking-wider text-slate-400">
            Information
          </h5>

          {/* Size / Items */}
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5">
              <HardDrive size={13} className="text-slate-400" />
              {isFolder ? 'Contains' : 'File Size'}
            </span>
            <span className="font-semibold text-slate-800">
              {isFolder 
                ? `${folder?.itemCount ?? 0} item${folder?.itemCount === 1 ? '' : 's'}` 
                : file?.formattedSize}
            </span>
          </div>

          {/* MIME Type (for files) */}
          {!isFolder && file && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <FileCode size={13} className="text-slate-400" />
                MIME Type
              </span>
              <span className="font-mono text-[11px] text-slate-700 truncate max-w-[180px]" title={file.mimeType}>
                {file.mimeType}
              </span>
            </div>
          )}

          {/* AI Document Intelligence Status (for files) */}
          {!isFolder && file && (
            <div className="flex items-center justify-between py-1 border-t border-slate-50">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Sparkles size={13} className="text-blue-500" />
                AI Index
              </span>
              <div className="flex items-center gap-1.5">
                {(() => {
                  const currentStatus = localStatus || file.aiStatus || 'not_supported';
                  switch (currentStatus) {
                    case 'indexed':
                      return (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <CheckCircle2 size={12} />
                          Indexed ({file.chunkCount || 0} chunks)
                        </span>
                      );
                    case 'pending':
                      return (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          <RefreshCw size={12} className="animate-spin" />
                          Indexing...
                        </span>
                      );
                    case 'failed':
                      return (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          <AlertTriangle size={12} />
                          Failed
                        </span>
                      );
                    default:
                      return (
                        <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                          Not supported
                        </span>
                      );
                  }
                })()}

                {/* Reindex Button for supported files */}
                {file.extension !== 'other' && file.aiStatus !== 'not_supported' && (
                  <button
                    type="button"
                    onClick={handleReindex}
                    disabled={reindexing}
                    className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-slate-100 transition-colors disabled:opacity-50"
                    title="Re-index document"
                  >
                    <RefreshCw size={12} className={reindexing ? 'animate-spin' : ''} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Last Modified */}
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Clock size={13} className="text-slate-400" />
              Modified
            </span>
            <div className="text-right">
              <span className="font-semibold text-slate-800 block">
                {formatRelativeDate(item.updatedAt || item.createdAt)}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {formatFullDateTime(item.updatedAt || item.createdAt)}
              </span>
            </div>
          </div>

          {/* Created Date */}
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Calendar size={13} className="text-slate-400" />
              Created
            </span>
            <span className="font-semibold text-slate-700">
              {formatFullDateTime(item.createdAt)}
            </span>
          </div>
        </div>

        {/* Management Actions */}
        <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
          {/* Viewers cannot rename */}
          {onRename && !isViewer && (
            <button
              type="button"
              onClick={() => onRename(item, type)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Edit3 size={13} className="text-slate-500" />
              <span>Rename</span>
            </button>
          )}

          {/* Only owners can delete */}
          {onDelete && isOwner && (
            <button
              type="button"
              onClick={() => onDelete(item, type)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
