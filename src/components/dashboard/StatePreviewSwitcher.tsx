import React, { useEffect, useState } from 'react';
import { Bug, CheckCircle2, Loader2, AlertCircle, FileX } from 'lucide-react';
import { UIState } from '../../types/drive';

interface StatePreviewSwitcherProps {
  currentState: UIState;
  onStateChange: (state: UIState) => void;
}

/**
 * StatePreviewSwitcher
 * Development-only component to preview empty, loading, and error states.
 * Strictly hidden from normal interface unless explicit '?dev=true' is in the URL.
 */
export const StatePreviewSwitcher: React.FC<StatePreviewSwitcherProps> = ({
  currentState,
  onStateChange,
}) => {
  const [isDevParamPresent, setIsDevParamPresent] = useState(false);

  useEffect(() => {
    // Only show if explicitly requested via query parameter '?dev=true' or hash '#dev'
    const hasDevQuery = window.location.search.includes('dev=true') || window.location.hash.includes('dev');
    setIsDevParamPresent(hasDevQuery);
  }, []);

  if (!isDevParamPresent) {
    return null;
  }

  const states: { id: UIState; label: string; icon: React.ReactNode }[] = [
    { id: 'normal', label: 'Normal', icon: <CheckCircle2 size={13} /> },
    { id: 'loading', label: 'Loading', icon: <Loader2 size={13} /> },
    { id: 'empty', label: 'Empty', icon: <FileX size={13} /> },
    { id: 'error', label: 'Error', icon: <AlertCircle size={13} /> },
  ];

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 p-1.5 bg-slate-900/90 text-white rounded-2xl shadow-xl backdrop-blur-md border border-slate-700 text-xs">
      <div className="flex items-center gap-1 px-2 text-slate-400 font-bold uppercase text-[10px]">
        <Bug size={12} />
        <span>Dev State</span>
      </div>
      {states.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onStateChange(id)}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-medium transition-colors ${
            currentState === id
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          {icon}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
};
