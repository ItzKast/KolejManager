export type TrackingMode = 'count' | 'level';

export type ItemLevel = 'full' | 'half' | 'low' | 'empty';

export type ItemCategory = 'Food' | 'Toiletries' | 'Clothes' | 'Other';

export type FilterCategory = 'All' | ItemCategory;

export type AppTab = 'inventory' | 'bring';

export type ThemePreference = 'system' | 'light' | 'dark';

export type SyncStatus =
  | 'local'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'error';

export interface InventoryItem {
  id: string;
  room_id: string;
  name: string;
  category: ItemCategory;
  tracking_mode: TrackingMode;
  quantity: number;
  unit: string;
  min_threshold: number;
  level: ItemLevel;
  manual_bring: boolean;
  is_one_off: boolean;
  packed: boolean;
  bring_qty: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface NewItemInput {
  name: string;
  category: ItemCategory;
  tracking_mode: TrackingMode;
  quantity: number;
  unit: string;
  min_threshold: number;
  level: ItemLevel;
  manual_bring?: boolean;
  is_one_off?: boolean;
  bring_qty?: number;
  notes?: string;
}

export interface SyncConfig {
  roomCode: string;
  pin: string;
  customSupabaseUrl: string;
  customSupabaseAnonKey: string;
}

export interface BackupPayload {
  app: 'KolejManager';
  version: 1;
  exportedAt: string;
  items: InventoryItem[];
}

export const CATEGORIES: FilterCategory[] = [
  'All',
  'Food',
  'Toiletries',
  'Clothes',
  'Other',
];

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Food',
  'Toiletries',
  'Clothes',
  'Other',
];

export const COMMON_UNITS = [
  'pcs',
  'bottles',
  'cans',
  'packs',
  'pairs',
  'rolls',
  'boxes',
] as const;

export const LEVEL_ORDER: ItemLevel[] = ['full', 'half', 'low', 'empty'];

export const LEVEL_META: Record<
  ItemLevel,
  {
    label: string;
    shortLabel: string;
    description: string;
    dotClass: string;
    activePillClass: string;
    badgeClass: string;
    barCount: number;
  }
> = {
  full: {
    label: 'Full / Plenty',
    shortLabel: 'Full',
    description: 'Well stocked',
    dotClass: 'bg-[#34C759] dark:bg-[#30D158]',
    activePillClass:
      'bg-[#34C759] dark:bg-[#30D158] text-white shadow-sm',
    badgeClass:
      'bg-[#34C759]/15 text-[#248A3D] dark:bg-[#30D158]/20 dark:text-[#30D158]',
    barCount: 4,
  },
  half: {
    label: 'Half / Good',
    shortLabel: 'Half',
    description: 'Still okay',
    dotClass: 'bg-[#007AFF] dark:bg-[#0A84FF]',
    activePillClass:
      'bg-[#007AFF] dark:bg-[#0A84FF] text-white shadow-sm',
    badgeClass:
      'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]',
    barCount: 3,
  },
  low: {
    label: 'Low / Running out',
    shortLabel: 'Low',
    description: 'Bring soon',
    dotClass: 'bg-[#FF9500] dark:bg-[#FF9F0A]',
    activePillClass:
      'bg-[#FF9500] dark:bg-[#FF9F0A] text-white shadow-sm',
    badgeClass:
      'bg-[#FF9500]/15 text-[#C96B00] dark:bg-[#FF9F0A]/20 dark:text-[#FF9F0A]',
    barCount: 2,
  },
  empty: {
    label: 'Empty / Out',
    shortLabel: 'Empty',
    description: 'Needs restock',
    dotClass: 'bg-[#FF3B30] dark:bg-[#FF453A]',
    activePillClass:
      'bg-[#FF3B30] dark:bg-[#FF453A] text-white shadow-sm',
    badgeClass:
      'bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/20 dark:text-[#FF453A]',
    barCount: 1,
  },
};

export function isItemAutoLow(item: InventoryItem): boolean {
  if (item.is_one_off) return false;
  if (item.tracking_mode === 'level') {
    return item.level === 'low' || item.level === 'empty';
  }
  return item.min_threshold > 0 && item.quantity < item.min_threshold;
}

export function isItemInBringList(item: InventoryItem): boolean {
  return item.is_one_off || item.manual_bring || isItemAutoLow(item);
}

export function getSuggestedBringQty(item: InventoryItem): number {
  if (item.tracking_mode === 'count' && !item.is_one_off) {
    if (item.min_threshold > 0 && item.quantity < item.min_threshold) {
      return Math.max(1, item.min_threshold - item.quantity + 1);
    }
  }
  return Math.max(1, item.bring_qty || 1);
}

export function formatCountUnit(quantity: number, unit: string): string {
  const cleanUnit = (unit || 'pcs').trim();
  if (quantity === 1) {
    if (cleanUnit === 'pcs') return '1 pc';
    if (cleanUnit === 'boxes') return '1 box';
    if (cleanUnit.endsWith('s') && cleanUnit.length > 2) {
      return `1 ${cleanUnit.slice(0, -1)}`;
    }
  }
  return `${quantity} ${cleanUnit}`;
}

export function getUrgencyScore(item: InventoryItem): number {
  if (item.tracking_mode === 'level') {
    if (item.level === 'empty') return 0;
    if (item.level === 'low') return 1;
    if (item.manual_bring) return 2;
    if (item.level === 'half') return 3;
    return 4;
  }
  if (item.quantity === 0) return 0;
  if (item.min_threshold > 0 && item.quantity < item.min_threshold) return 1;
  if (item.manual_bring) return 2;
  return 4;
}
