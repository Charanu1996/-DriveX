import React, { useState, useEffect } from 'react';
import { UserPlus, X, Loader2, ShieldCheck, Trash2, CheckCircle2, AlertCircle, FileText, Folder } from 'lucide-react';
import { shareApi } from '../../api/shareApi';
import { ShareItem, ShareRole, ShareResourceType, ShareUser } from '../../types/share';

interface ShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
  resourceType: ShareResourceType;
  resourceId: string;
  resourceName: string;
  onShareUpdated?: () => void;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  isOpen,
  onClose,
  resourceType,
  resourceId,
  resourceName,
  onShareUpdated,
}) => {
  const [shares, setShares] = useState<ShareItem[]>([]);
  const [owner, setOwner] = useState<ShareUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [updatingShareId, setUpdatingShareId] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [roleInput, setRoleInput] = useState<ShareRole>('viewer');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Load shares when modal opens
  useEffect(() => {
    if (isOpen && resourceId) {
      loadShares();
      setEmailInput('');
      setRoleInput('viewer');
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen, resourceId, resourceType]);

  const loadShares = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await shareApi.getShares(resourceType, resourceId);
      setShares(data.shares || []);
      setOwner(data.owner || null);
    } catch (err: any) {
      setError(err.message || 'Failed to load sharing details');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleAddShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) {
      setError('Please enter an email address');
      return;
    }

    setIsAdding(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await shareApi.createShare(resourceType, resourceId, emailInput.trim(), roleInput);
      setSuccessMsg(res.message || `Shared with ${emailInput.trim()}`);
      setEmailInput('');
      await loadShares();
      if (onShareUpdated) onShareUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to share resource');
    } finally {
      setIsAdding(false);
    }
  };

  const handleRoleChange = async (shareId: string, newRole: ShareRole) => {
    setUpdatingShareId(shareId);
    setError(null);
    setSuccessMsg(null);
    try {
      await shareApi.updateShare(shareId, newRole);
      setSuccessMsg('Permission role updated');
      setShares((prev) =>
        prev.map((s) => (s.id === shareId ? { ...s, role: newRole } : s))
      );
      if (onShareUpdated) onShareUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to update share role');
    } finally {
      setUpdatingShareId(null);
    }
  };

  const handleRevokeShare = async (shareId: string, userEmail?: string) => {
    setUpdatingShareId(shareId);
    setError(null);
    setSuccessMsg(null);
    try {
      await shareApi.deleteShare(shareId);
      setSuccessMsg(`Access revoked${userEmail ? ` for ${userEmail}` : ''}`);
      setShares((prev) => prev.filter((s) => s.id !== shareId));
      if (onShareUpdated) onShareUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke share access');
    } finally {
      setUpdatingShareId(null);
    }
  };

  const getInitials = (name?: string, email?: string) => {
    if (name && name.trim()) {
      return name
        .trim()
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    }
    return email ? email[0].toUpperCase() : 'U';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
              {resourceType === 'folder' ? <Folder size={20} /> : <FileText size={20} />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-800 truncate">
                Share "{resourceName}"
              </h2>
              <p className="text-xs text-slate-500 capitalize">
                {resourceType} sharing & permissions
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Notifications */}
          {error && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-medium">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Add People Form */}
          <form onSubmit={handleAddShare} className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Add people
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                placeholder="User's registered email..."
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-slate-400"
              />
              <div className="flex gap-2">
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as ShareRole)}
                  className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-none focus:border-blue-500"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <button
                  type="submit"
                  disabled={isAdding || !emailInput.trim()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none rounded-xl shadow-sm transition-colors shrink-0"
                >
                  {isAdding ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <>
                      <UserPlus size={16} />
                      <span>Share</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* People with access list */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              People with access
            </h3>

            {isLoading ? (
              <div className="flex items-center justify-center py-6 text-slate-400">
                <Loader2 size={24} className="animate-spin text-blue-500" />
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {/* Owner Row */}
                {owner && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                        {getInitials(owner.name, owner.email)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {owner.name}
                          </p>
                          <span className="text-[10px] font-medium text-slate-500 bg-slate-200/80 px-1.5 py-0.5 rounded">
                            You
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">{owner.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shrink-0">
                      <ShieldCheck size={14} className="text-blue-500" />
                      <span>Owner</span>
                    </div>
                  </div>
                )}

                {/* Shared Users */}
                {shares.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    Not shared with anyone else yet.
                  </p>
                ) : (
                  shares.map((share) => {
                    const u = share.sharedWith;
                    const isUpdating = updatingShareId === share.id;

                    return (
                      <div
                        key={share.id}
                        className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                            {getInitials(u?.name, u?.email)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 truncate">
                              {u?.name || 'DriveX User'}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{u?.email}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isUpdating ? (
                            <Loader2 size={16} className="animate-spin text-slate-400 mx-3" />
                          ) : (
                            <>
                              <select
                                value={share.role}
                                onChange={(e) => handleRoleChange(share.id, e.target.value as ShareRole)}
                                className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
                              >
                                <option value="viewer">Viewer</option>
                                <option value="editor">Editor</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => handleRevokeShare(share.id, u?.email)}
                                title="Remove access"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 bg-slate-50 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
