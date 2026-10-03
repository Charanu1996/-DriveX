import React from 'react';
import { ViewMode } from '../../types/drive';

interface LoadingSkeletonProps {
  viewMode?: ViewMode;
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ 
  viewMode = 'grid', 
  count = 4 
}) => {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Folders Skeleton */}
      <section>
        <div className="h-5 w-28 bg-slate-200 rounded-md mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div 
              key={`folder-skel-${idx}`} 
              className="p-4 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-3 w-full">
                <div className="w-10 h-10 rounded-lg bg-slate-200 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-3/4 bg-slate-200 rounded" />
                  <div className="h-3 w-1/3 bg-slate-100 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Files Skeleton */}
      <section>
        <div className="h-5 w-20 bg-slate-200 rounded-md mb-4" />
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: count }).map((_, idx) => (
              <div 
                key={`file-grid-skel-${idx}`} 
                className="rounded-2xl bg-white border border-slate-200/80 p-3 space-y-3 shadow-sm"
              >
                <div className="h-32 w-full bg-slate-100 rounded-xl" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-200 shrink-0" />
                  <div className="space-y-1 flex-1">
                    <div className="h-3.5 w-4/5 bg-slate-200 rounded" />
                    <div className="h-2.5 w-2/5 bg-slate-100 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-sm divide-y divide-slate-100">
            {Array.from({ length: count }).map((_, idx) => (
              <div key={`file-list-skel-${idx}`} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 w-1/3">
                  <div className="w-9 h-9 rounded-lg bg-slate-200 shrink-0" />
                  <div className="h-4 w-40 bg-slate-200 rounded" />
                </div>
                <div className="h-3.5 w-20 bg-slate-100 rounded" />
                <div className="h-3.5 w-24 bg-slate-100 rounded" />
                <div className="h-3.5 w-16 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
