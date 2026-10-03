import React from 'react';
import { Cloud, HardDrive, ArrowUpRight } from 'lucide-react';
import { StorageInfo } from '../../types/drive';

interface StorageCardProps {
  storage: StorageInfo;
  className?: string;
}

export const StorageCard: React.FC<StorageCardProps> = ({ storage, className = '' }) => {
  return (
    <div className={`p-4 rounded-2xl bg-gradient-to-b from-white to-slate-50/90 border border-slate-200/80 shadow-md shadow-slate-200/40 backdrop-blur-xs drivex-card-3d ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-slate-700 font-semibold text-sm">
          <HardDrive size={18} className="text-blue-600" />
          <span>Storage</span>
        </div>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
          {storage.percentage}%
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-100 rounded-full h-2 mb-2 overflow-hidden">
        <div 
          className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2 rounded-full transition-all duration-500 ease-out" 
          style={{ width: `${Math.min(storage.percentage, 100)}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
        <span>{storage.formattedUsed} used</span>
        <span>{storage.formattedTotal} total</span>
      </div>

      <button
        type="button"
        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100/80 active:bg-blue-200 rounded-xl transition-colors duration-150"
        onClick={() => alert('Storage upgrade simulation: DriveX Pro plans will be available in future stages.')}
      >
        <Cloud size={14} />
        <span>Get more storage</span>
        <ArrowUpRight size={13} className="opacity-70" />
      </button>
    </div>
  );
};
