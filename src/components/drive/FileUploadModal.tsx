import React, { useState, useRef, useCallback } from 'react';
import { UploadCloud, X, CheckCircle, AlertCircle, AlertTriangle, Trash2, Loader2, Plus } from 'lucide-react';
import { FileTypeIcon } from '../common/FileTypeIcon';
import { getFileExtension } from '../../types/file';

interface FileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (files: File[]) => Promise<void>;
  targetFolderName?: string;
}

interface SelectedFileItem {
  id: string;
  file: File;
  error?: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
}

const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB (3,221,225,472 bytes)
const SIZE_LIMIT_ERROR = 'Each file must not exceed 3 GB.';

export const FileUploadModal: React.FC<FileUploadModalProps> = ({
  isOpen,
  onClose,
  onUpload,
  targetFolderName = 'My Drive',
}) => {
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = useCallback(() => {
    setSelectedFiles([]);
    setIsUploading(false);
    setUploadSuccess(false);
    setGeneralError(null);
    setIsDragOver(false);
  }, []);

  const handleClose = () => {
    if (isUploading) return;
    resetState();
    onClose();
  };

  const validateAndAddFiles = (newFiles: File[]) => {
    setGeneralError(null);

    const totalCount = selectedFiles.length + newFiles.length;
    if (totalCount > MAX_FILES) {
      setGeneralError('Maximum 3 files can be uploaded at once.');
      return;
    }

    const newItems: SelectedFileItem[] = [];
    let hasSizeError = false;

    for (const file of newFiles) {
      // Avoid duplicate file names if already added
      const isDuplicate = selectedFiles.some((item) => item.file.name === file.name && item.file.size === file.size);
      if (isDuplicate) continue;

      let fileError: string | undefined;
      if (file.size > MAX_FILE_SIZE_BYTES) {
        fileError = SIZE_LIMIT_ERROR;
        hasSizeError = true;
      }

      newItems.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        error: fileError,
        status: fileError ? 'error' : 'pending',
      });
    }

    if (hasSizeError) {
      setGeneralError(SIZE_LIMIT_ERROR);
    }

    setSelectedFiles((prev) => {
      const combined = [...prev, ...newItems];
      if (combined.length > MAX_FILES) {
        setGeneralError('Maximum 3 files can be uploaded at once.');
        return combined.slice(0, MAX_FILES);
      }
      return combined;
    });
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndAddFiles(Array.from(e.target.files));
    }
    // Reset file input value so re-selecting same files triggers change
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAddFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleRemoveFile = (id: string) => {
    if (isUploading) return;
    const remaining = selectedFiles.filter((item) => item.id !== id);
    setSelectedFiles(remaining);

    // If remaining files are all valid, clear general size error
    const anyErrors = remaining.some((item) => item.error);
    if (!anyErrors && generalError === SIZE_LIMIT_ERROR) {
      setGeneralError(null);
    }
    if (remaining.length <= MAX_FILES && generalError === 'Maximum 3 files can be uploaded at once.') {
      setGeneralError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0 || isUploading) return;

    // Independent frontend validation: Maximum 3 files
    if (selectedFiles.length > MAX_FILES) {
      setGeneralError('Maximum 3 files can be uploaded at once.');
      return;
    }

    // Independent frontend validation: Each file <= 3 GB
    const invalidFiles = selectedFiles.filter((item) => item.file.size > MAX_FILE_SIZE_BYTES);
    if (invalidFiles.length > 0) {
      setGeneralError(SIZE_LIMIT_ERROR);
      return;
    }

    setIsUploading(true);
    setGeneralError(null);

    // Set statuses to uploading
    setSelectedFiles((prev) =>
      prev.map((item) => ({ ...item, status: 'uploading' }))
    );

    try {
      const rawFiles = selectedFiles.map((item) => item.file);
      await onUpload(rawFiles);

      // Set statuses to success
      setSelectedFiles((prev) =>
        prev.map((item) => ({ ...item, status: 'success' }))
      );
      setUploadSuccess(true);

      setTimeout(() => {
        handleClose();
      }, 750);
    } catch (err: any) {
      setGeneralError(err.message || 'File upload failed. Please try again.');
      setSelectedFiles((prev) =>
        prev.map((item) => ({ ...item, status: 'error' }))
      );
    } finally {
      setIsUploading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  if (!isOpen) return null;

  const hasInvalidFile = selectedFiles.some((item) => item.error || item.file.size > MAX_FILE_SIZE_BYTES);
  const canUpload = selectedFiles.length > 0 && selectedFiles.length <= MAX_FILES && !hasInvalidFile && !isUploading;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
              <UploadCloud size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Upload Files</h3>
              <p className="text-xs text-slate-400">Destination: {targetFolderName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle size={16} className="shrink-0 text-rose-500" />
              <span className="font-medium">{generalError}</span>
            </div>
          )}

          {uploadSuccess ? (
            <div className="py-8 text-center space-y-3 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle size={32} />
              </div>
              <h4 className="text-base font-bold text-slate-800">Upload Complete!</h4>
              <p className="text-xs text-slate-500">
                {selectedFiles.length} {selectedFiles.length === 1 ? 'file has' : 'files have'} been stored securely in DriveX.
              </p>
            </div>
          ) : (
            <>
              {/* Dropzone Area */}
              {selectedFiles.length < MAX_FILES && (
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragEnter={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all duration-200 select-none ${
                    isDragOver
                      ? 'border-blue-500 bg-blue-50/50 scale-[1.01]'
                      : 'border-slate-200 hover:border-blue-400 bg-slate-50/60 hover:bg-blue-50/20'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileInputChange}
                    disabled={isUploading}
                    className="hidden"
                  />

                  <div className="space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-2xs">
                      <UploadCloud size={24} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-700">
                        Drag & drop files here, or <span className="text-blue-600 underline">browse</span>
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Up to 3 files • Maximum 3 GB per file
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Selected Files List Preview */}
              {selectedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-1">
                    <span>Selected Files ({selectedFiles.length} / {MAX_FILES})</span>
                    {selectedFiles.length < MAX_FILES && !isUploading && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 font-semibold"
                      >
                        <Plus size={14} /> Add more
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {selectedFiles.map((item) => {
                      const ext = getFileExtension(item.file.name);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                            item.error
                              ? 'bg-rose-50/50 border-rose-200'
                              : item.status === 'success'
                              ? 'bg-emerald-50/50 border-emerald-200'
                              : 'bg-white border-slate-200/80 shadow-2xs hover:shadow-xs'
                          }`}
                        >
                          <div className="shrink-0">
                            {item.error ? (
                              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                                <AlertTriangle size={18} />
                              </div>
                            ) : (
                              <FileTypeIcon extension={ext} size={28} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 truncate" title={item.file.name}>
                              {item.file.name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] text-slate-400">
                                {formatFileSize(item.file.size)}
                              </span>
                              {item.error ? (
                                <span className="text-[11px] font-semibold text-rose-600">
                                  • {item.error}
                                </span>
                              ) : item.status === 'uploading' ? (
                                <span className="text-[11px] font-semibold text-blue-600 flex items-center gap-1">
                                  <Loader2 size={11} className="animate-spin" /> Uploading...
                                </span>
                              ) : item.status === 'success' ? (
                                <span className="text-[11px] font-semibold text-emerald-600">
                                  • Ready
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  • Ready to upload
                                </span>
                              )}
                            </div>
                          </div>

                          {!isUploading && (
                            <button
                              type="button"
                              onClick={() => handleRemoveFile(item.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              title="Remove file"
                              aria-label="Remove file"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Uploading progress bar */}
              {isUploading && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Loader2 size={13} className="animate-spin text-blue-600" />
                      Uploading files to DriveX storage...
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-blue-600 h-1.5 rounded-full animate-pulse w-4/5" />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            {!uploadSuccess && (
              <button
                type="submit"
                disabled={!canUpload}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-xs transition-all cursor-pointer"
              >
                {isUploading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <span>
                    Upload {selectedFiles.length > 0 ? `${selectedFiles.length} ` : ''}
                    {selectedFiles.length === 1 ? 'File' : 'Files'}
                  </span>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
