import {
  BackupPayload,
  InventoryItem,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemLevel,
  LEVEL_ORDER,
  SyncConfig,
  ThemePreference,
} from '@/types/inventory';

const ITEMS_STORAGE_KEY = 'kolej_items_v1';
const SYNC_CONFIG_KEY = 'kolej_sync_config_v1';
const THEME_PREF_KEY = 'kolej_theme_pref';

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  roomCode: '',
  pin: '',
  customSupabaseUrl: '',
  customSupabaseAnonKey: '',
};

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC4122 v4 fallback (works on non-HTTPS LAN dev URLs in Safari)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateRoomCode(): string {
  const words = ['DORM', 'KOLEJ', 'ROOM', 'CAMPUS', 'STUDY', 'HOME'];
  const prefix = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

export function normalizeRoomCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

/**
 * Deterministic room key derivation.
 * If a PIN is set, mixes Room Code + PIN via SHA-256 (or a deterministic FNV/SHA fallback over plain HTTP)
 * so both devices must know the same Room Code AND PIN to read/write the shared inventory.
 */
export async function deriveRoomId(
  roomCode: string,
  pin: string
): Promise<string> {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return 'local';

  const cleanPin = pin.trim();
  if (!cleanPin) {
    return cleanCode;
  }

  const input = `kolejmanager:${cleanCode}:${cleanPin}`;
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
    return `${cleanCode}-${hashHex}`;
  }

  // Fallback deterministic 64-bit hex digest for non-secure HTTP LAN testing
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const fallbackHex =
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h1 >>> 0).toString(16).padStart(8, '0');
  return `${cleanCode}-${fallbackHex}`;
}

export function loadLocalItems(): InventoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ITEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => sanitizeItem(item))
      .filter((i): i is InventoryItem => i !== null);
  } catch {
    return [];
  }
}

export function saveLocalItems(items: InventoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadSyncConfig(): SyncConfig {
  if (typeof window === 'undefined') return DEFAULT_SYNC_CONFIG;
  try {
    const raw = window.localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return DEFAULT_SYNC_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    return {
      roomCode: typeof parsed.roomCode === 'string' ? parsed.roomCode : '',
      pin: typeof parsed.pin === 'string' ? parsed.pin : '',
      customSupabaseUrl:
        typeof parsed.customSupabaseUrl === 'string'
          ? parsed.customSupabaseUrl
          : '',
      customSupabaseAnonKey:
        typeof parsed.customSupabaseAnonKey === 'string'
          ? parsed.customSupabaseAnonKey
          : '',
    };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors
  }
}

export function loadThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  const stored = window.localStorage.getItem(THEME_PREF_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored;
  }
  return 'system';
}

export function saveThemePreference(pref: ThemePreference): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THEME_PREF_KEY, pref);
  const prefersDark =
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = pref === 'dark' || (pref === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

export function sanitizeItem(raw: unknown, fallbackRoomId = 'local'): InventoryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.trim() : '';
  if (!name) return null;

  const category: ItemCategory = ITEM_CATEGORIES.includes(
    r.category as ItemCategory
  )
    ? (r.category as ItemCategory)
    : 'Other';

  const tracking_mode = r.tracking_mode === 'count' ? 'count' : 'level';
  const level: ItemLevel = LEVEL_ORDER.includes(r.level as ItemLevel)
    ? (r.level as ItemLevel)
    : 'full';

  const now = new Date().toISOString();
  return {
    id: typeof r.id === 'string' && r.id.length > 0 ? r.id : generateId(),
    room_id:
      typeof r.room_id === 'string' && r.room_id.length > 0
        ? r.room_id
        : fallbackRoomId,
    name,
    category,
    tracking_mode,
    quantity: Math.max(0, Number.isFinite(Number(r.quantity)) ? Math.floor(Number(r.quantity)) : 1),
    unit: typeof r.unit === 'string' && r.unit.trim() ? r.unit.trim() : 'pcs',
    min_threshold: Math.max(
      0,
      Number.isFinite(Number(r.min_threshold)) ? Math.floor(Number(r.min_threshold)) : 2
    ),
    level,
    manual_bring: Boolean(r.manual_bring),
    is_one_off: Boolean(r.is_one_off),
    packed: Boolean(r.packed),
    bring_qty: Math.max(
      1,
      Number.isFinite(Number(r.bring_qty)) ? Math.floor(Number(r.bring_qty)) : 1
    ),
    notes: typeof r.notes === 'string' ? r.notes : '',
    created_at: typeof r.created_at === 'string' ? r.created_at : now,
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : now,
  };
}

export function exportItemsToJson(items: InventoryItem[]): void {
  const payload: BackupPayload = {
    app: 'KolejManager',
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kolejmanager-backup-${dateTag}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJson(
  jsonText: string,
  targetRoomId: string
): InventoryItem[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as BackupPayload).items)
      ? (parsed as BackupPayload).items
      : null;

  if (!rawList) {
    throw new Error('Invalid backup file format. Expected a KolejManager JSON export.');
  }

  const items = rawList
    .map((entry) => sanitizeItem(entry, targetRoomId))
    .filter((i): i is InventoryItem => i !== null)
    .map((item) => ({
      ...item,
      room_id: targetRoomId,
      updated_at: new Date().toISOString(),
    }));

  if (items.length === 0 && rawList.length > 0) {
    throw new Error('No valid inventory items were found in this backup file.');
  }

  return items;
}

export function createStarterItems(roomId: string): InventoryItem[] {
  const now = new Date().toISOString();
  const base = (
    overrides: Partial<InventoryItem> & {
      name: string;
      category: ItemCategory;
      tracking_mode: 'count' | 'level';
    }
  ): InventoryItem => ({
    id: generateId(),
    room_id: roomId,
    quantity: 1,
    unit: 'pcs',
    min_threshold: 2,
    level: 'full',
    manual_bring: false,
    is_one_off: false,
    packed: false,
    bring_qty: 1,
    notes: '',
    created_at: now,
    updated_at: now,
    ...overrides,
  });

  return [
    base({
      name: 'Toothpaste',
      category: 'Toiletries',
      tracking_mode: 'level',
      level: 'low',
      notes: 'Mint whitening',
    }),
    base({
      name: 'Shower Gel',
      category: 'Toiletries',
      tracking_mode: 'level',
      level: 'half',
    }),
    base({
      name: 'Toilet Paper',
      category: 'Toiletries',
      tracking_mode: 'count',
      quantity: 1,
      unit: 'rolls',
      min_threshold: 3,
      bring_qty: 4,
    }),
    base({
      name: 'T-Shirts',
      category: 'Clothes',
      tracking_mode: 'count',
      quantity: 5,
      unit: 'pcs',
      min_threshold: 3,
      bring_qty: 3,
    }),
    base({
      name: 'Socks',
      category: 'Clothes',
      tracking_mode: 'count',
      quantity: 2,
      unit: 'pairs',
      min_threshold: 4,
      bring_qty: 4,
    }),
    base({
      name: 'Ground Coffee',
      category: 'Food',
      tracking_mode: 'level',
      level: 'empty',
      notes: 'Medium roast',
    }),
    base({
      name: 'Pasta Packs',
      category: 'Food',
      tracking_mode: 'count',
      quantity: 3,
      unit: 'packs',
      min_threshold: 2,
      bring_qty: 2,
    }),
    base({
      name: 'Olive Oil & Spices',
      category: 'Food',
      tracking_mode: 'level',
      level: 'full',
    }),
    base({
      name: 'Laundry Detergent Pods',
      category: 'Other',
      tracking_mode: 'count',
      quantity: 6,
      unit: 'pcs',
      min_threshold: 4,
      bring_qty: 10,
    }),
  ];
}
