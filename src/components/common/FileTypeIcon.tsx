import React from 'react';
import { 
  FileText, 
  FileCode2, 
  FileSpreadsheet, 
  Presentation, 
  Image as ImageIcon, 
  Video, 
  Archive, 
  File as GenericFile 
} from 'lucide-react';
import { FileExtension } from '../../types/drive';

interface FileTypeIconProps {
  extension: FileExtension;
  className?: string;
  size?: number;
}

export const FileTypeIcon: React.FC<FileTypeIconProps> = ({ 
  extension, 
  className = '', 
  size = 22 
}) => {
  switch (extension) {
    case 'pdf':
      return (
        <div className={`p-2 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0 ${className}`}>
          <FileText size={size} strokeWidth={2} />
        </div>
      );
    case 'docx':
    case 'doc':
      return (
        <div className={`p-2 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 ${className}`}>
          <FileText size={size} strokeWidth={2} />
        </div>
      );
    case 'xlsx':
      return (
        <div className={`p-2 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 ${className}`}>
          <FileSpreadsheet size={size} strokeWidth={2} />
        </div>
      );
    case 'pptx':
      return (
        <div className={`p-2 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 ${className}`}>
          <Presentation size={size} strokeWidth={2} />
        </div>
      );
    case 'java':
    case 'js':
    case 'ts':
    case 'py':
      return (
        <div className={`p-2 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 ${className}`}>
          <FileCode2 size={size} strokeWidth={2} />
        </div>
      );
    case 'png':
    case 'jpg':
      return (
        <div className={`p-2 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 ${className}`}>
          <ImageIcon size={size} strokeWidth={2} />
        </div>
      );
    case 'mp4':
      return (
        <div className={`p-2 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 ${className}`}>
          <Video size={size} strokeWidth={2} />
        </div>
      );
    case 'zip':
      return (
        <div className={`p-2 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 ${className}`}>
          <Archive size={size} strokeWidth={2} />
        </div>
      );
    default:
      return (
        <div className={`p-2 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 ${className}`}>
          <GenericFile size={size} strokeWidth={2} />
        </div>
      );
  }
};
