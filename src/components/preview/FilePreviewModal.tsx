import React, { useState, useEffect } from 'react';
import { 
  X, 
  Download, 
  AlertTriangle, 
  Loader2, 
  Sparkles, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw,
  Copy,
  Check
} from 'lucide-react';
import { DriveFile } from '../../types/file';
import { FileTypeIcon } from '../common/FileTypeIcon';
import { fileApi } from '../../api/fileApi';
import { formatRelativeDate, formatFullDateTime } from '../../utils/dateUtils';

interface FilePreviewModalProps {
  file: DriveFile | null;
  isOpen: boolean;
  onClose: () => void;
  onDownload?: (file: DriveFile) => void;
  onAskAI?: (file: DriveFile) => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  isOpen,
  onClose,
  onDownload,
  onAskAI,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isTruncated, setIsTruncated] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [copiedText, setCopiedText] = useState<boolean>(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Load preview data when modal opens or file changes
  useEffect(() => {
    if (!isOpen || !file) {
      setBlobUrl(null);
      setTextContent(null);
      setError(null);
      setLoading(false);
      setZoomLevel(1);
      setCopiedText(false);
      return;
    }

    let isSubscribed = true;
    let cleanupFn: (() => void) | null = null;

    const loadPreview = async () => {
      setLoading(true);
      setError(null);
      setBlobUrl(null);
      setTextContent(null);
      setZoomLevel(1);
      setCopiedText(false);

      const ext = file.extension.toLowerCase();
      const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext) || file.mimeType.startsWith('image/');
      const isPdf = ext === 'pdf' || file.mimeType === 'application/pdf';
      const isText = [
        'txt', 'md', 'json', 'js', 'ts', 'tsx', 'jsx', 'py', 'java', 'html', 'css', 'csv', 'log', 'sh', 'xml', 'yaml', 'yml'
      ].includes(ext) || file.mimeType.startsWith('text/') || file.mimeType === 'application/json';

      try {
        if (isImage || isPdf) {
          const res = await fileApi.getPreviewBlobUrl(file.id);
          if (isSubscribed) {
            setBlobUrl(res.url);
            cleanupFn = res.revoke;
          } else {
            res.revoke();
          }
        } else if (isText) {
          const res = await fileApi.getTextPreview(file.id);
          if (isSubscribed) {
            setTextContent(res.content);
            setIsTruncated(res.isTruncated);
          }
        }
      } catch (err: any) {
        if (isSubscribed) {
          console.error('Failed to load file preview:', err);
          setError(err.message || 'Unable to load preview for this file');
        }
      } finally {
        if (isSubscribed) {
          setLoading(false);
        }
      }
    };

    loadPreview();

    return () => {
      isSubscribed = false;
      if (cleanupFn) cleanupFn();
    };
  }, [isOpen, file]);

  if (!isOpen || !file) return null;

  const ext = file.extension.toLowerCase();
  const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext) || file.mimeType.startsWith('image/');
  const isPdf = ext === 'pdf' || file.mimeType === 'application/pdf';
  const isText = [
    'txt', 'md', 'json', 'js', 'ts', 'tsx', 'jsx', 'py', 'java', 'html', 'css', 'csv', 'log', 'sh', 'xml', 'yaml', 'yml'
  ].includes(ext) || file.mimeType.startsWith('text/') || file.mimeType === 'application/json';

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => setZoomLevel(1);

  const handleCopyText = async () => {
    if (!textContent) return;
    try {
      await navigator.clipboard.writeText(textContent);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-[95vw] lg:w-[90vw] max-w-7xl h-[94vh] sm:h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200/80 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <FileTypeIcon extension={file.extension} size={30} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-slate-800 truncate" title={file.name}>
                {file.name}
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span className="font-semibold uppercase text-slate-600 bg-slate-200/70 px-1.5 py-0.5 rounded text-[10px]">
                  {file.extension}
                </span>
                <span>•</span>
                <span>{file.formattedSize}</span>
                <span>•</span>
                <span>Modified {formatRelativeDate(file.updatedAt || file.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 ml-4">
            {/* Ask AI Action */}
            {onAskAI && (
              <button
                type="button"
                onClick={() => onAskAI(file)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200/80 text-blue-700 text-xs font-semibold rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer group"
                title="Ask Drive X AI about this document"
              >
                <Sparkles size={14} className="text-blue-600 group-hover:rotate-12 transition-transform" />
                <span className="hidden sm:inline">Drive X AI</span>
              </button>
            )}

            {/* Direct Download Action */}
            {onDownload && (
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer"
                title="Download file"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}

            {/* Close Modal */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
              title="Close (Esc)"
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Large Preview Content Canvas */}
        <div className="flex-1 bg-slate-100/70 p-4 sm:p-6 overflow-hidden flex flex-col items-center justify-center relative">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-slate-500 animate-pulse">
              <Loader2 size={36} className="animate-spin text-blue-600" />
              <span className="text-sm font-semibold">Loading document preview...</span>
            </div>
          ) : error ? (
            <div className="max-w-md text-center bg-white p-8 rounded-3xl shadow-md border border-slate-200 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-2xs">
                <AlertTriangle size={28} />
              </div>
              <h4 className="text-base font-bold text-slate-800">Preview Unavailable</h4>
              <p className="text-xs text-slate-500">{error}</p>
              {onDownload && (
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors"
                >
                  <Download size={14} />
                  <span>Download file instead</span>
                </button>
              )}
            </div>
          ) : isImage && blobUrl ? (
            <div className="w-full h-full flex flex-col">
              {/* Image Controls toolbar */}
              <div className="flex items-center justify-center gap-2 mb-3">
                <div className="inline-flex items-center gap-1 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-200/80 shadow-sm text-xs text-slate-600">
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    disabled={zoomLevel <= 0.5}
                    className="p-1 hover:text-blue-600 disabled:opacity-40 rounded cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    className="px-2 py-0.5 hover:bg-slate-100 rounded font-semibold cursor-pointer"
                    title="Reset to 100%"
                  >
                    {Math.round(zoomLevel * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    disabled={zoomLevel >= 3}
                    className="p-1 hover:text-blue-600 disabled:opacity-40 rounded cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn size={16} />
                  </button>
                  <div className="w-px h-4 bg-slate-200 mx-1" />
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    className="p-1 hover:text-blue-600 rounded cursor-pointer"
                    title="Reset Zoom"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {/* Scrollable image viewport */}
              <div className="flex-1 overflow-auto flex items-center justify-center p-2 rounded-2xl bg-slate-200/40">
                <div
                  className="transition-transform duration-200 ease-out origin-center"
                  style={{ transform: `scale(${zoomLevel})` }}
                >
                  <img
                    src={blobUrl}
                    alt={file.name}
                    className="max-w-[85vw] max-h-[72vh] object-contain rounded-xl shadow-lg border border-slate-200/80 bg-white"
                  />
                </div>
              </div>
            </div>
          ) : isPdf && blobUrl ? (
            <div className="w-full h-full rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-white">
              <iframe
                src={`${blobUrl}#toolbar=1`}
                title={file.name}
                className="w-full h-full border-0"
              />
            </div>
          ) : isText && textContent !== null ? (
            <div className="w-full h-full flex flex-col bg-slate-900 rounded-2xl overflow-hidden shadow-xl border border-slate-800">
              {/* Code viewer bar */}
              <div className="bg-slate-800/80 px-4 py-2 flex items-center justify-between border-b border-slate-700 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <span className="font-mono text-emerald-400 font-semibold">{file.extension.toUpperCase()}</span>
                  <span>•</span>
                  <span>{textContent.split('\n').length} lines</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedText ? (
                      <>
                        <Check size={13} className="text-emerald-400" />
                        <span className="text-emerald-400 font-medium">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isTruncated && (
                <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs text-amber-300">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>Large document truncated to first 100 KB. Download to view the entire file.</span>
                  </div>
                  {onDownload && (
                    <button
                      type="button"
                      onClick={() => onDownload(file)}
                      className="underline font-semibold hover:text-white shrink-0 ml-2"
                    >
                      Download full file
                    </button>
                  )}
                </div>
              )}
              <div className="flex-1 overflow-auto p-4 select-text">
                <pre className="font-mono text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-all">
                  {textContent}
                </pre>
              </div>
            </div>
          ) : (
            /* Unsupported File Fallback */
            <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-lg border border-slate-200/80 text-center flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
                <FileTypeIcon extension={file.extension} size={36} />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-800">{file.name}</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Preview is not supported for <span className="font-semibold uppercase text-slate-700">{file.extension}</span> files.
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  You can download the file to inspect its contents on your computer.
                </p>
              </div>
              {onDownload && (
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Download size={15} />
                  <span>Download ({file.formattedSize})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="px-6 py-3 border-t border-slate-200/80 bg-white flex items-center justify-between text-xs text-slate-400 shrink-0">
          <div>
            <span>Created: {formatFullDateTime(file.createdAt)}</span>
          </div>
          <div className="flex items-center gap-3">
            <span>MIME: {file.mimeType}</span>
            <span>•</span>
            <span>Size: {file.formattedSize}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
