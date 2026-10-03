import React, { useState } from 'react';
import { 
  Folder, 
  Star, 
  MoreVertical, 
  Trash2, 
  Download, 
  Edit3, 
  FolderOpen, 
  Eye, 
  Info,
  UserPlus
} from 'lucide-react';
import { DriveFolder, DriveFile } from '../../types/file';
import { FileTypeIcon } from '../common/FileTypeIcon';

interface FileListProps {
  folders: DriveFolder[];
  files: DriveFile[];
  onOpenFolder?: (folderId: string, folderName: string) => void;
  onRenameFolder?: (folder: DriveFolder) => void;
  onDeleteFolder?: (folder: DriveFolder) => void;
  onDownloadFile?: (file: DriveFile) => void;
  onRenameFile?: (file: DriveFile) => void;
  onDeleteFile?: (file: DriveFile) => void;
  onToggleStarFolder?: (id: string) => void;
  onToggleStarFile?: (id: string) => void;
  onPreviewFile?: (file: DriveFile) => void;
  onViewDetailsItem?: (item: DriveFile | DriveFolder, type: 'file' | 'folder') => void;
  onShareItem?: (item: DriveFile | DriveFolder, type: 'file' | 'folder') => void;
}

export const FileList: React.FC<FileListProps> = ({
  folders,
  files,
  onOpenFolder,
  onRenameFolder,
  onDeleteFolder,
  onDownloadFile,
  onRenameFile,
  onDeleteFile,
  onToggleStarFolder,
  onToggleStarFile,
  onPreviewFile,
  onViewDetailsItem,
  onShareItem,
}) => {
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  return (
    <div className="bg-white/95 rounded-2xl border border-slate-200/80 shadow-md shadow-slate-200/40 overflow-hidden backdrop-blur-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th className="py-3 px-4 w-10"></th>
              <th className="py-3 px-4 min-w-[200px]">Name</th>
              <th className="py-3 px-4 hidden sm:table-cell">Owner</th>
              <th className="py-3 px-4 hidden md:table-cell">Last Modified</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4 w-12 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {/* Folder Rows */}
            {folders.map((folder) => {
              const isFolderStarred = folder.isStarred ?? (folder as any).starred ?? false;
              const role = (folder as any).role as 'owner' | 'editor' | 'viewer' | undefined;
              const isViewer = role === 'viewer';
              const isOwner = !role || role === 'owner';

              return (
                <tr 
                  key={folder.id} 
                  className="group hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => onOpenFolder && onOpenFolder(folder.id, folder.name)}
                  onMouseLeave={() => activeMenuId === folder.id && setActiveMenuId(null)}
                >
                  {/* Star Cell */}
                  <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    {onToggleStarFolder && (
                      <button
                        type="button"
                        onClick={() => onToggleStarFolder(folder.id)}
                        className={`p-1 rounded transition-colors ${
                          isFolderStarred 
                            ? 'text-amber-400 hover:text-amber-500' 
                            : 'text-slate-300 hover:text-slate-400 opacity-0 group-hover:opacity-100'
                        }`}
                        title={isFolderStarred ? 'Remove from starred' : 'Add to starred'}
                      >
                        <Star size={15} fill={isFolderStarred ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </td>

                  {/* Name & Folder Icon */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${folder.color || '#3b82f6'}15`, color: folder.color || '#3b82f6' }}
                      >
                        <Folder size={18} fill="currentColor" fillOpacity={0.25} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors truncate max-w-xs sm:max-w-md">
                          {folder.name}
                        </span>
                        {role && (
                          <span
                            className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                              role === 'viewer'
                                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {role}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Owner */}
                  <td className="py-3 px-4 text-slate-500 text-xs hidden sm:table-cell">
                    {(folder as any).owner?.name || 'me'}
                  </td>

                  {/* Last Modified */}
                  <td className="py-3 px-4 text-slate-400 text-xs hidden md:table-cell">
                    {formatDate(folder.updatedAt || folder.createdAt)}
                  </td>

                  {/* Size / Items */}
                  <td className="py-3 px-4 text-slate-400 text-xs">
                    {folder.itemCount} {folder.itemCount === 1 ? 'item' : 'items'}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setActiveMenuId(activeMenuId === folder.id ? null : folder.id)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {activeMenuId === folder.id && (
                      <div 
                        className="absolute right-4 top-10 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs text-slate-700 font-medium animate-in fade-in zoom-in-95 duration-100 text-left"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button 
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                          onClick={() => {
                            setActiveMenuId(null);
                            onOpenFolder && onOpenFolder(folder.id, folder.name);
                          }}
                        >
                          <FolderOpen size={14} className="text-slate-400" />
                          <span>Open folder</span>
                        </button>

                        {onShareItem && isOwner && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer text-blue-600 font-semibold"
                            onClick={() => {
                              setActiveMenuId(null);
                              onShareItem(folder, 'folder');
                            }}
                          >
                            <UserPlus size={14} />
                            <span>Share</span>
                          </button>
                        )}

                        {onViewDetailsItem && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onViewDetailsItem(folder, 'folder');
                            }}
                          >
                            <Info size={14} className="text-slate-400" />
                            <span>Folder details</span>
                          </button>
                        )}

                        {onToggleStarFolder && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onToggleStarFolder(folder.id);
                            }}
                          >
                            <Star size={14} className={isFolderStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'} />
                            <span>{isFolderStarred ? 'Unstar' : 'Add to starred'}</span>
                          </button>
                        )}

                        {onRenameFolder && !isViewer && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onRenameFolder(folder);
                            }}
                          >
                            <Edit3 size={14} className="text-slate-400" />
                            <span>Rename</span>
                          </button>
                        )}

                        {onDeleteFolder && isOwner && (
                          <>
                            <hr className="my-1 border-slate-100" />
                            <button 
                              type="button"
                              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-rose-50 text-rose-600 cursor-pointer"
                              onClick={() => {
                                setActiveMenuId(null);
                                onDeleteFolder(folder);
                              }}
                            >
                              <Trash2 size={14} />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}

            {/* File Rows */}
            {files.map((file) => {
              const isFileStarred = file.isStarred ?? (file as any).starred ?? false;
              const role = (file as any).role as 'owner' | 'editor' | 'viewer' | undefined;
              const isViewer = role === 'viewer';
              const isOwner = !role || role === 'owner';

              return (
                <tr 
                  key={file.id} 
                  className="group hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => onPreviewFile && onPreviewFile(file)}
                  onDoubleClick={() => onPreviewFile ? onPreviewFile(file) : (onDownloadFile && onDownloadFile(file))}
                  onMouseLeave={() => activeMenuId === file.id && setActiveMenuId(null)}
                >
                  {/* Star Cell */}
                  <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    {onToggleStarFile && (
                      <button
                        type="button"
                        onClick={() => onToggleStarFile(file.id)}
                        className={`p-1 rounded transition-colors ${
                          isFileStarred 
                            ? 'text-amber-400 hover:text-amber-500' 
                            : 'text-slate-300 hover:text-slate-400 opacity-0 group-hover:opacity-100'
                        }`}
                        title={isFileStarred ? 'Remove from starred' : 'Add to starred'}
                      >
                        <Star size={15} fill={isFileStarred ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </td>

                  {/* Name & File Icon */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <FileTypeIcon extension={file.extension} size={18} className="w-8 h-8 !p-1.5 rounded-lg" />
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors truncate max-w-xs sm:max-w-md">
                          {file.name}
                        </span>
                        {role && (
                          <span
                            className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                              role === 'viewer'
                                ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {role}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Owner */}
                  <td className="py-3 px-4 text-slate-500 text-xs hidden sm:table-cell">
                    {(file as any).owner?.name || 'me'}
                  </td>

                  {/* Last Modified */}
                  <td className="py-3 px-4 text-slate-400 text-xs hidden md:table-cell">
                    {formatDate(file.updatedAt || file.createdAt)}
                  </td>

                  {/* Size */}
                  <td className="py-3 px-4 text-slate-500 text-xs font-medium">
                    {file.formattedSize}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setActiveMenuId(activeMenuId === file.id ? null : file.id)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {activeMenuId === file.id && (
                      <div 
                        className="absolute right-4 top-10 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs text-slate-700 font-medium animate-in fade-in zoom-in-95 duration-100 text-left"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onPreviewFile && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onPreviewFile(file);
                            }}
                          >
                            <Eye size={14} className="text-slate-400" />
                            <span>Preview</span>
                          </button>
                        )}

                        {onShareItem && isOwner && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer text-blue-600 font-semibold"
                            onClick={() => {
                              setActiveMenuId(null);
                              onShareItem(file, 'file');
                            }}
                          >
                            <UserPlus size={14} />
                            <span>Share</span>
                          </button>
                        )}

                        {onViewDetailsItem && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onViewDetailsItem(file, 'file');
                            }}
                          >
                            <Info size={14} className="text-slate-400" />
                            <span>File details</span>
                          </button>
                        )}

                        {onToggleStarFile && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onToggleStarFile(file.id);
                            }}
                          >
                            <Star size={14} className={isFileStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'} />
                            <span>{isFileStarred ? 'Unstar' : 'Add to starred'}</span>
                          </button>
                        )}

                        {onDownloadFile && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onDownloadFile(file);
                            }}
                          >
                            <Download size={14} className="text-slate-400" />
                            <span>Download</span>
                          </button>
                        )}

                        {onRenameFile && !isViewer && (
                          <button 
                            type="button"
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setActiveMenuId(null);
                              onRenameFile(file);
                            }}
                          >
                            <Edit3 size={14} className="text-slate-400" />
                            <span>Rename</span>
                          </button>
                        )}

                        {onDeleteFile && isOwner && (
                          <>
                            <hr className="my-1 border-slate-100" />
                            <button 
                              type="button"
                              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-rose-50 text-rose-600 cursor-pointer"
                              onClick={() => {
                                setActiveMenuId(null);
                                onDeleteFile(file);
                              }}
                            >
                              <Trash2 size={14} />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
