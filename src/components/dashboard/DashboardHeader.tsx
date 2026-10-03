import React, { useState } from 'react';
import { 
  FolderPlus, 
  Upload, 
  LayoutGrid, 
  List, 
  ArrowUpDown, 
  Check, 
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { ViewMode, SortOption, SortField } from '../../types/drive';
import { BreadcrumbItem } from '../../types/file';

interface DashboardHeaderProps {
  title: string;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortOption: SortOption;
  onSortChange: (option: SortOption) => void;
  onOpenNewFolder: () => void;
  onOpenUpload: () => void;
  totalItems: number;
  breadcrumbs?: BreadcrumbItem[];
  onNavigateBreadcrumb?: (folderId: string | null) => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  title,
  viewMode,
  onViewModeChange,
  sortOption,
  onSortChange,
  onOpenNewFolder,
  onOpenUpload,
  totalItems,
  breadcrumbs,
  onNavigateBreadcrumb,
}) => {
  const [sortOpen, setSortOpen] = useState(false);

  const sortFields: { label: string; field: SortField }[] = [
    { label: 'Name', field: 'name' },
    { label: 'Last modified', field: 'date' },
    { label: 'File size', field: 'size' },
    { label: 'File type', field: 'type' },
  ];

  const handleSelectField = (field: SortField) => {
    if (sortOption.field === field) {
      // Toggle direction if already selected
      onSortChange({
        field,
        order: sortOption.order === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onSortChange({
        field,
        order: 'asc',
      });
    }
    setSortOpen(false);
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200/80">
      {/* Title & Item Count or Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav className="flex items-center flex-wrap gap-1.5 text-sm font-medium text-slate-500">
            <button
              type="button"
              onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(null)}
              className="hover:text-blue-600 transition-colors cursor-pointer text-slate-600 hover:underline"
            >
              My Drive
            </button>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id || idx}>
                  <ChevronRight size={14} className="text-slate-400 shrink-0" />
                  {isLast ? (
                    <span className="font-bold text-slate-900 text-lg tracking-tight">
                      {crumb.name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(crumb.id)}
                      className="hover:text-blue-600 transition-colors cursor-pointer text-slate-600 hover:underline"
                    >
                      {crumb.name}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        ) : (
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
            {title}
          </h1>
        )}
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 w-fit">
          {totalItems} items
        </span>
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* New Folder Button */}
        <button
          type="button"
          onClick={onOpenNewFolder}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
        >
          <FolderPlus size={16} className="text-blue-600" />
          <span>New folder</span>
        </button>

        {/* Upload Button */}
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs hover:shadow-md hover:shadow-blue-500/20 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
        >
          <Upload size={16} />
          <span>Upload</span>
        </button>

        <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block" />

        {/* Sort Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSortOpen(!sortOpen)}
            className="inline-flex items-center gap-2 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-2xs transition-all"
            aria-expanded={sortOpen}
            aria-label="Sort items"
          >
            <ArrowUpDown size={15} className="text-slate-500" />
            <span className="hidden sm:inline">Sort:</span>
            <span className="capitalize text-blue-600 font-bold">
              {sortOption.field} ({sortOption.order === 'asc' ? '↑' : '↓'})
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {sortOpen && (
            <div 
              className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100"
              onMouseLeave={() => setSortOpen(false)}
            >
              <div className="px-3 py-1 font-bold text-[10px] uppercase tracking-wider text-slate-400">
                Sort By
              </div>
              {sortFields.map(({ label, field }) => (
                <button
                  key={field}
                  type="button"
                  onClick={() => handleSelectField(field)}
                  className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-50 text-left font-medium"
                >
                  <span className={sortOption.field === field ? 'text-blue-600 font-semibold' : ''}>
                    {label}
                  </span>
                  {sortOption.field === field && (
                    <span className="flex items-center gap-1 text-[11px] text-blue-600 font-bold">
                      {sortOption.order === 'asc' ? 'Ascending (A-Z)' : 'Descending (Z-A)'}
                      <Check size={14} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Grid/List View Toggle */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/60">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded-lg transition-all ${
              viewMode === 'grid'
                ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                : 'text-slate-500 hover:text-slate-700'
            }`}
            title="Grid view"
            aria-label="Grid view"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded-lg transition-all ${
              viewMode === 'list'
                ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                : 'text-slate-500 hover:text-slate-700'
            }`}
            title="List view"
            aria-label="List view"
          >
            <List size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
