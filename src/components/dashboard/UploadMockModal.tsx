import React, { useState, useRef } from 'react';
import { X, UploadCloud, FileCheck, CheckCircle } from 'lucide-react';
import { FileItem, FileExtension } from '../../types/drive';

interface UploadMockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddMockFile: (file: FileItem) => void;
}

export const UploadMockModal: React.FC<UploadMockModalProps> = ({
  isOpen,
  onClose,
  onAddMockFile,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const getExtensionFromName = (name: string): FileExtension => {
    const ext = name.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf': return 'pdf';
      case 'docx':
      case 'doc': return 'docx';
      case 'xlsx': return 'xlsx';
      case 'pptx': return 'pptx';
      case 'java': return 'java';
      case 'py': return 'py';
      case 'js': return 'js';
      case 'ts': return 'ts';
      case 'png': return 'png';
      case 'jpg': return 'jpg';
      case 'mp4': return 'mp4';
      case 'zip': return 'zip';
      default: return 'other';
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleProcessFile = (fileName: string, fileSize: number) => {
    setUploadedFileName(fileName);
    setUploadProgress(15);

    // Simulate quick frontend progress
    const timer1 = setTimeout(() => setUploadProgress(65), 180);
    const timer2 = setTimeout(() => {
      setUploadProgress(100);
      const newMockFile: FileItem = {
        id: `file-mock-${Date.now()}`,
        name: fileName,
        extension: getExtensionFromName(fileName),
        size: fileSize,
        formattedSize: formatFileSize(fileSize),
        updatedAt: 'Just now',
        isStarred: false,
        owner: {
          name: 'Alex Morgan',
          email: 'alex.morgan@drivex.io',
        },
      };

      onAddMockFile(newMockFile);

      setTimeout(() => {
        setUploadProgress(null);
        setUploadedFileName(null);
        onClose();
      }, 700);
    }, 450);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file.name, file.size);
    }
  };

  const handleSimulateSample = (sampleName: string, sampleSize: number) => {
    handleProcessFile(sampleName, sampleSize);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <UploadCloud size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-800">Upload to DriveX</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {uploadProgress !== null ? (
            <div className="py-8 text-center space-y-3">
              {uploadProgress === 100 ? (
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle size={28} />
                </div>
              ) : (
                <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center animate-spin">
                  <UploadCloud size={24} />
                </div>
              )}
              <h4 className="text-sm font-bold text-slate-800">
                {uploadProgress === 100 ? 'Upload Complete!' : `Uploading ${uploadedFileName}...`}
              </h4>
              <div className="w-full max-w-xs mx-auto bg-slate-100 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-200" 
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-xs text-slate-400">
                {uploadProgress === 100 ? 'Added to your DriveX workspace' : `${uploadProgress}% finished`}
              </p>
            </div>
          ) : (
            <>
              {/* Drag and drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleProcessFile(file.name, file.size);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-8 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                  dragOver 
                    ? 'border-blue-500 bg-blue-50/50' 
                    : 'border-slate-200 hover:border-blue-400 bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center mb-3">
                  <UploadCloud size={24} />
                </div>
                <p className="text-sm font-semibold text-slate-700 mb-1">
                  Click to browse or drop file here
                </p>
                <p className="text-xs text-slate-400">
                  Files are handled purely client-side for Stage 1
                </p>
              </div>

              {/* Quick sample upload buttons */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Or quickly add a sample file:
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => handleSimulateSample('System Architecture.pdf', 3840000)}
                    className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-left transition-colors"
                  >
                    <FileCheck size={16} className="text-red-500" />
                    <span className="truncate">Architecture.pdf</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulateSample('Budget 2026.xlsx', 1048576)}
                    className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-left transition-colors"
                  >
                    <FileCheck size={16} className="text-emerald-500" />
                    <span className="truncate">Budget 2026.xlsx</span>
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
