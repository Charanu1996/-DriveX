import React from 'react';
import { DriveFolder, DriveFile } from '../../types/file';
import { FolderCard } from './FolderCard';
import { FileCard } from './FileCard';

interface FileGridProps {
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

export const FileGrid: React.FC<FileGridProps> = ({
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
  return (
    <div className="space-y-8">
      {/* Folders Section */}
      {folders.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Folders ({folders.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {folders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                onOpen={onOpenFolder}
                onRename={onRenameFolder}
                onDelete={onDeleteFolder}
                onToggleStar={onToggleStarFolder}
                onViewDetails={(f) => onViewDetailsItem && onViewDetailsItem(f, 'folder')}
                onShare={(f) => onShareItem && onShareItem(f, 'folder')}
              />
            ))}
          </div>
        </section>
      )}

      {/* Files Section */}
      {files.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Files ({files.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {files.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                onDownload={onDownloadFile}
                onRename={onRenameFile}
                onDelete={onDeleteFile}
                onToggleStar={onToggleStarFile}
                onPreview={onPreviewFile}
                onViewDetails={(f) => onViewDetailsItem && onViewDetailsItem(f, 'file')}
                onShare={(f) => onShareItem && onShareItem(f, 'file')}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
