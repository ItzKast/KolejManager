'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  Monitor,
  Moon,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  InventoryItem,
  SyncConfig,
  SyncStatus,
  ThemePreference,
} from '@/types/inventory';
import {
  exportItemsToJson,
  generateRoomCode,
  loadThemePreference,
  normalizeRoomCode,
  parseBackupJson,
  saveThemePreference,
} from '@/lib/storage';
import { resolveSupabaseCredentials } from '@/lib/supabase';

interface SyncSettingsSheetProps {
  open: boolean;
  syncConfig: SyncConfig;
  activeRoomId: string;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  items: InventoryItem[];
  onClose: () => void;
  onSaveSyncConfig: (config: SyncConfig) => void;
  onSyncNow: () => void;
  onImportItems: (items: InventoryItem[], mode: 'merge' | 'replace') => void;
  onToast: (message: string) => void;
}

export function SyncSettingsSheet({
  open,
  syncConfig,
  activeRoomId,
  syncStatus,
  syncError,
  lastSyncedAt,
  items,
  onClose,
  onSaveSyncConfig,
  onSyncNow,
  onImportItems,
  onToast,
}: SyncSettingsSheetProps) {
  const [roomCode, setRoomCode] = useState(syncConfig.roomCode);
  const [pin, setPin] = useState(syncConfig.pin);
  const [customUrl, setCustomUrl] = useState(syncConfig.customSupabaseUrl);
  const [customAnonKey, setCustomAnonKey] = useState(
    syncConfig.customSupabaseAnonKey
  );
  const [showSupabaseAdvanced, setShowSupabaseAdvanced] = useState(false);
  const [copied, setCopied] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>('system');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setRoomCode(syncConfig.roomCode);
    setPin(syncConfig.pin);
    setCustomUrl(syncConfig.customSupabaseUrl);
    setCustomAnonKey(syncConfig.customSupabaseAnonKey);
    setImportError(null);
    setThemePref(loadThemePreference());

    const creds = resolveSupabaseCredentials(syncConfig);
    setShowSupabaseAdvanced(creds.source === 'none');

    if (typeof window !== 'undefined') {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone ===
          true;
      setIsStandalone(standalone);
    }
  }, [open, syncConfig]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const creds = resolveSupabaseCredentials({
    roomCode,
    pin,
    customSupabaseUrl: customUrl,
    customSupabaseAnonKey: customAnonKey,
  });

  const handleSaveCloud = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSyncConfig({
      roomCode: normalizeRoomCode(roomCode),
      pin: pin.trim(),
      customSupabaseUrl: customUrl.trim(),
      customSupabaseAnonKey: customAnonKey.trim(),
    });
    onToast(
      normalizeRoomCode(roomCode)
        ? `Connected to room ${normalizeRoomCode(roomCode)}`
        : 'Switched to Local Storage mode'
    );
  };

  const handleGenerateRoom = () => {
    const code = generateRoomCode();
    setRoomCode(code);
  };

  const handleCopyCode = async () => {
    const clean = normalizeRoomCode(roomCode);
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopied(true);
      onToast(`Copied room code ${clean}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast(`Room code: ${clean}`);
    }
  };

  const handleShareLink = async () => {
    const clean = normalizeRoomCode(roomCode);
    if (!clean || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(clean)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KolejManager Dorm Sync',
          text: `Open this link on your iPad or iPhone to sync room ${clean}${pin ? ' (enter your PIN in Sync settings)' : ''}.`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled share sheet or unsupported
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast('Sync link copied to clipboard');
    } catch {
      onToast(shareUrl);
    }
  };

  const handleThemeChange = (pref: ThemePreference) => {
    setThemePref(pref);
    saveThemePreference(pref);
  };

  const handleExport = () => {
    exportItemsToJson(items);
    onToast(`Exported ${items.length} items to JSON`);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);

    try {
      const text = await file.text();
      const parsed = parseBackupJson(text, activeRoomId);
      onImportItems(parsed, importMode);
      onToast(
        `${importMode === 'replace' ? 'Restored' : 'Merged'} ${parsed.length} items`
      );
      onClose();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Could not import JSON file.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const statusMeta: Record<
    SyncStatus,
    { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    synced: {
      label: 'Real-time Cloud Sync Active',
      color: 'text-ios-green bg-ios-green/12',
      icon: Cloud,
    },
    syncing: {
      label: 'Syncing changes...',
      color: 'text-ios-blue bg-ios-blue/12',
      icon: RefreshCw,
    },
    connecting: {
      label: 'Connecting to Supabase...',
      color: 'text-ios-blue bg-ios-blue/12',
      icon: RefreshCw,
    },
    offline: {
      label: 'Offline (saved locally)',
      color: 'text-ios-orange bg-ios-orange/12',
      icon: WifiOff,
    },
    local: {
      label: 'Local Device Only',
      color: 'text-ios-secondary bg-ios-surface2',
      icon: CloudOff,
    },
    error: {
      label: 'Sync Error',
      color: 'text-ios-red bg-ios-red/12',
      icon: CloudOff,
    },
  };

  const CurrentStatusIcon = statusMeta[syncStatus].icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sync and Backup Settings"
    >
      <div
        className="w-full md:max-w-lg bg-ios-bg md:rounded-ios-sheet rounded-t-ios-sheet shadow-ios-sheet max-h-[92dvh] flex flex-col overflow-hidden animate-slide-up md:animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="w-10 h-1.5 rounded-full bg-ios-tertiary/60" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ios-separator">
          <div className="w-14" />
          <h2 className="text-[17px] font-semibold text-ios-label">
            Sync &amp; Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[16px] font-semibold text-ios-blue min-h-[40px] px-1"
          >
            Done
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4 space-y-5 pb-8 pb-safe">
          {/* Status Banner */}
          <div className="bg-ios-surface rounded-ios-lg border border-ios-separator p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${statusMeta[syncStatus].color}`}
                >
                  <CurrentStatusIcon
                    className={`w-5 h-5 ${
                      syncStatus === 'syncing' || syncStatus === 'connecting'
                        ? 'animate-spin'
                        : ''
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-ios-label truncate">
                    {statusMeta[syncStatus].label}
                  </p>
                  <p className="text-[12px] text-ios-secondary truncate">
                    {syncError
                      ? syncError
                      : lastSyncedAt
                        ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Changes always save instantly on this device'}
                  </p>
                </div>
              </div>

              {syncStatus !== 'local' && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="tap-scale h-9 px-3 rounded-full bg-ios-surface2 text-[13px] font-semibold text-ios-label shrink-0"
                >
                  Sync
                </button>
              )}
            </div>
          </div>

          {/* Room Code & PIN Form */}
          <form onSubmit={handleSaveCloud} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
                iPhone &amp; iPad Pairing
              </p>
              <button
                type="button"
                onClick={handleGenerateRoom}
                className="text-[13px] font-medium text-ios-blue inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate Code
              </button>
            </div>

            <div className="bg-ios-surface rounded-ios-lg border border-ios-separator divide-y divide-ios-separator">
              <div className="px-4 py-3">
                <label
                  htmlFor="room-code"
                  className="block text-[12px] font-medium text-ios-secondary mb-1"
                >
                  Room Code (enter the same code on both devices)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="room-code"
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    placeholder="e.g. DORM-4821"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="flex-1 bg-transparent text-[17px] font-mono font-semibold text-ios-label placeholder:text-ios-tertiary focus:outline-none"
                  />
                  {roomCode.trim() && (
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      aria-label="Copy Room Code"
                      className="tap-scale w-9 h-9 rounded-full bg-ios-surface2 flex items-center justify-center text-ios-label"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-ios-green" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="px-4 py-3">
                <label
                  htmlFor="room-pin"
                  className="block text-[12px] font-medium text-ios-secondary mb-1"
                >
                  Optional PIN (recommended for extra privacy)
                </label>
                <input
                  id="room-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Optional 4-digit PIN"
                  className="w-full bg-transparent text-[16px] text-ios-label placeholder:text-ios-tertiary focus:outline-none"
                />
              </div>

              {/* Collapsible Supabase Config */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowSupabaseAdvanced((s) => !s)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-ios-blue" />
                    <span className="text-[14px] font-medium text-ios-label">
                      Supabase Project Credentials
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[12px] font-medium ${
                        creds.source !== 'none'
                          ? 'text-ios-green'
                          : 'text-ios-orange'
                      }`}
                    >
                      {creds.source === 'env'
                        ? 'Configured (.env)'
                        : creds.source === 'custom'
                          ? 'Custom'
                          : 'Not Set'}
                    </span>
                    {showSupabaseAdvanced ? (
                      <ChevronUp className="w-4 h-4 text-ios-secondary" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-ios-secondary" />
                    )}
                  </div>
                </button>

                {showSupabaseAdvanced && (
                  <div className="px-4 pb-4 space-y-3 border-t border-ios-separator pt-3 bg-ios-bg/40">
                    <p className="text-[12px] text-ios-secondary leading-relaxed">
                      Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                      and{' '}
                      <code className="font-mono">
                        NEXT_PUBLIC_SUPABASE_ANON_KEY
                      </code>{' '}
                      in Vercel, or paste them here to override on this device.
                    </p>
                    <div>
                      <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                        Supabase Project URL
                      </label>
                      <input
                        type="url"
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        placeholder="https://xxxxx.supabase.co"
                        className="w-full px-3 h-10 rounded-[10px] bg-ios-surface border border-ios-separator text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:border-ios-blue"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                        Supabase Anon Public Key
                      </label>
                      <input
                        type="password"
                        value={customAnonKey}
                        onChange={(e) => setCustomAnonKey(e.target.value)}
                        placeholder="eyJhbGciOi..."
                        className="w-full px-3 h-10 rounded-[10px] bg-ios-surface border border-ios-separator text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:border-ios-blue"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="tap-scale flex-1 h-12 rounded-ios bg-ios-blue text-white font-semibold text-[15px] shadow-sm"
              >
                {roomCode.trim() ? 'Connect & Sync Room' : 'Use Local Only'}
              </button>
              {roomCode.trim() && (
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="tap-scale h-12 px-4 rounded-ios bg-ios-surface border border-ios-separator text-ios-blue font-semibold text-[15px] inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Pair</span>
                </button>
              )}
            </div>
          </form>

          {/* Manual iCloud Drive / JSON Backup */}
          <div className="space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary px-1">
              iCloud Drive / Manual JSON Backup
            </p>
            <div className="bg-ios-surface rounded-ios-lg border border-ios-separator p-4 space-y-3">
              <p className="text-[13px] text-ios-secondary leading-relaxed">
                Export your inventory as a JSON file to save in Apple Files /
                iCloud Drive, or restore from a previous backup.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="tap-scale h-11 rounded-ios bg-ios-surface2 text-ios-label font-semibold text-[14px] flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="tap-scale h-11 rounded-ios bg-ios-surface2 text-ios-label font-semibold text-[14px] flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[12px] text-ios-secondary">
                  When importing a backup:
                </span>
                <div className="inline-flex rounded-lg bg-ios-bg p-0.5 border border-ios-separator">
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-semibold ${
                      importMode === 'merge'
                        ? 'bg-ios-surface text-ios-label shadow-sm'
                        : 'text-ios-secondary'
                    }`}
                  >
                    Merge
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-semibold ${
                      importMode === 'replace'
                        ? 'bg-ios-surface text-ios-label shadow-sm'
                        : 'text-ios-secondary'
                    }`}
                  >
                    Replace All
                  </button>
                </div>
              </div>

              {importError && (
                <p className="text-[13px] text-ios-red font-medium">
                  {importError}
                </p>
              )}
            </div>
          </div>

          {/* Appearance */}
          <div className="space-y-2">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary px-1">
              Appearance
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-ios bg-ios-surface2">
              {(
                [
                  { id: 'system', label: 'System', icon: Monitor },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleThemeChange(id)}
                  className={`h-10 rounded-[10px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    themePref === id
                      ? 'bg-ios-surface text-ios-label shadow-sm'
                      : 'text-ios-secondary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* iOS Add to Home Screen Tip */}
          {!isStandalone && (
            <div className="bg-ios-blue/10 border border-ios-blue/20 rounded-ios-lg p-3.5 flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-ios-blue shrink-0 mt-0.5" />
              <div className="text-[13px] text-ios-label leading-snug">
                <p className="font-semibold mb-0.5">
                  Install on iPhone &amp; iPad
                </p>
                <p className="text-ios-secondary">
                  In Safari, tap the <strong>Share</strong> icon and choose{' '}
                  <strong>Add to Home Screen</strong> for the full-screen native
                  app experience and offline support.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
