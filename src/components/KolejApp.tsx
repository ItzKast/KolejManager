'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCheck,
  Cloud,
  CloudOff,
  Home,
  Luggage,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AppTab,
  CATEGORIES,
  FilterCategory,
  getUrgencyScore,
  InventoryItem,
  isItemAutoLow,
  isItemInBringList,
  ItemCategory,
  NewItemInput,
} from '@/types/inventory';
import { useInventory } from '@/hooks/useInventory';
import { CategoryPills } from '@/components/CategoryPills';
import { InventoryCard } from '@/components/InventoryCard';
import { BringListItem } from '@/components/BringListItem';
import { ItemFormSheet } from '@/components/ItemFormSheet';
import { SyncSettingsSheet } from '@/components/SyncSettingsSheet';

type SortOrder = 'urgency' | 'name';

export function KolejApp() {
  const {
    items,
    hydrated,
    syncConfig,
    activeRoomId,
    syncStatus,
    syncError,
    lastSyncedAt,
    updateSyncConfig,
    syncNow,
    addItem,
    updateItem,
    deleteItem,
    adjustQuantity,
    setItemLevel,
    toggleManualBring,
    togglePacked,
    setBringQty,
    setAllBringPacked,
    restockPackedItems,
    loadStarterPack,
    importItems,
  } = useInventory();

  const [activeTab, setActiveTab] = useState<AppTab>('inventory');
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('urgency');

  // Modals / Sheets
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [sheetDefaultOneOff, setSheetDefaultOneOff] = useState(false);
  const [syncSheetOpen, setSyncSheetOpen] = useState(false);

  // Quick one-off input inside Bring List
  const [quickOneOffName, setQuickOneOffName] = useState('');

  // Transient iOS Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Keep OS prefers-color-scheme listener live when ThemePreference === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      const pref = window.localStorage.getItem('kolej_theme_pref') || 'system';
      if (pref === 'system') {
        document.documentElement.classList.toggle('dark', e.matches);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Derived lists
  const dormItems = useMemo(
    () => items.filter((item) => !item.is_one_off),
    [items]
  );

  const bringListItems = useMemo(
    () => items.filter((item) => isItemInBringList(item)),
    [items]
  );

  const packedCount = useMemo(
    () => bringListItems.filter((item) => item.packed).length,
    [bringListItems]
  );

  const lowCount = useMemo(
    () => dormItems.filter((item) => isItemAutoLow(item)).length,
    [dormItems]
  );

  const categoryCounts = useMemo(() => {
    const source = activeTab === 'inventory' ? dormItems : bringListItems;
    const counts: Partial<Record<FilterCategory, number>> = {
      All: source.length,
    };
    for (const cat of CATEGORIES) {
      if (cat === 'All') continue;
      counts[cat] = source.filter((i) => i.category === cat).length;
    }
    return counts;
  }, [activeTab, dormItems, bringListItems]);

  const filteredDormItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = dormItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'urgency') {
        const diff = getUrgencyScore(a) - getUrgencyScore(b);
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name);
    });
  }, [dormItems, selectedCategory, searchQuery, sortOrder]);

  const filteredBringItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bringListItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    // Unpacked items first (most urgent at top), packed items smoothly settle below
    return [...list].sort((a, b) => {
      if (a.packed !== b.packed) return a.packed ? 1 : -1;
      const diff = getUrgencyScore(a) - getUrgencyScore(b);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }, [bringListItems, selectedCategory, searchQuery]);

  // Handlers
  const handleOpenAdd = (asOneOff = false) => {
    setEditingItem(null);
    setSheetDefaultOneOff(asOneOff);
    setItemSheetOpen(true);
  };

  const handleOpenEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setSheetDefaultOneOff(item.is_one_off);
    setItemSheetOpen(true);
  };

  const handleSaveItem = (data: NewItemInput, existingId?: string) => {
    if (existingId) {
      updateItem(existingId, data);
      showToast(`Updated ${data.name}`);
    } else {
      addItem(data);
      showToast(
        data.is_one_off
          ? `Added "${data.name}" to Bring List`
          : `Added "${data.name}" to Dorm`
      );
    }
  };

  const handleQuickAddOneOff = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickOneOffName.trim();
    if (!clean) return;
    const cat: ItemCategory =
      selectedCategory === 'All' ? 'Other' : selectedCategory;
    addItem({
      name: clean,
      category: cat,
      tracking_mode: 'count',
      quantity: 0,
      unit: 'pcs',
      min_threshold: 0,
      level: 'empty',
      is_one_off: true,
      manual_bring: false,
      bring_qty: 1,
    });
    setQuickOneOffName('');
    showToast(`Added "${clean}" to Bring List`);
  };

  const handleRemoveFromBring = (item: InventoryItem) => {
    if (item.is_one_off) {
      deleteItem(item.id);
      showToast(`Removed "${item.name}"`);
    } else {
      toggleManualBring(item.id);
      showToast(`Unflagged "${item.name}"`);
    }
  };

  const handleRestock = () => {
    const count = restockPackedItems();
    if (count > 0) {
      showToast(
        `Restocked ${count} ${count === 1 ? 'item' : 'items'} to dorm!`
      );
    }
  };

  const handleToggleSelectAll = () => {
    const ids = filteredBringItems.map((i) => i.id);
    const allPacked =
      filteredBringItems.length > 0 &&
      filteredBringItems.every((item) => item.packed);
    setAllBringPacked(ids, !allPacked);
  };

  const renderSyncPill = () => {
    let icon = <CloudOff className="w-3.5 h-3.5" />;
    let label = 'Local';
    let colorClass = 'bg-ios-surface2 text-ios-secondary';

    if (syncStatus === 'synced') {
      icon = <Cloud className="w-3.5 h-3.5" />;
      label = syncConfig.roomCode || 'Synced';
      colorClass = 'bg-ios-green/15 text-[#248A3D] dark:text-[#30D158]';
    } else if (syncStatus === 'syncing' || syncStatus === 'connecting') {
      icon = <RefreshCw className="w-3.5 h-3.5 animate-spin" />;
      label = 'Syncing';
      colorClass = 'bg-ios-blue/15 text-ios-blue';
    } else if (syncStatus === 'offline') {
      icon = <WifiOff className="w-3.5 h-3.5" />;
      label = 'Offline';
      colorClass = 'bg-ios-orange/15 text-[#C96B00] dark:text-[#FF9F0A]';
    } else if (syncStatus === 'error') {
      icon = <CloudOff className="w-3.5 h-3.5" />;
      label = 'Sync Error';
      colorClass = 'bg-ios-red/15 text-ios-red';
    }

    return (
      <button
        type="button"
        onClick={() => setSyncSheetOpen(true)}
        className={`tap-scale inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[13px] font-semibold transition-colors ${colorClass}`}
        aria-label="Open Cloud Sync and Backup Settings"
      >
        {icon}
        <span className="max-w-[110px] truncate">{label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-ios-bg">
      {/* Sticky iOS Frosted-Glass Navigation Header */}
      <header className="sticky top-0 z-30 ios-glass border-b border-ios-separator pt-safe">
        <div className="max-w-3xl mx-auto px-4 pt-3 pb-2.5 space-y-2.5">
          {/* Top Title Row */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-[26px] font-bold tracking-tight text-ios-label leading-tight">
                {activeTab === 'inventory' ? 'Dorm Inventory' : 'Bring From Home'}
              </h1>
              <p className="text-[13px] text-ios-secondary">
                {activeTab === 'inventory'
                  ? dormItems.length === 0
                    ? 'Track supplies in your dorm room'
                    : `${dormItems.length} ${dormItems.length === 1 ? 'item' : 'items'}${
                        lowCount > 0 ? ` · ${lowCount} running low` : ' · All stocked'
                      }`
                  : bringListItems.length === 0
                    ? 'Everything at your dorm is stocked'
                    : `${packedCount} of ${bringListItems.length} packed for trip`}
              </p>
            </div>
            {renderSyncPill()}
          </div>

          {/* iOS Rounded Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-ios-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'inventory'
                  ? 'Search dorm inventory...'
                  : 'Search packing list...'
              }
              className="w-full h-10 pl-10 pr-9 rounded-[12px] bg-ios-surface2/80 text-[15px] text-ios-label placeholder:text-ios-secondary focus:outline-none focus:ring-2 focus:ring-ios-blue/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-full flex items-center justify-center text-ios-secondary absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Horizontal Scrollable Category Filter Pills */}
          <CategoryPills
            selected={selectedCategory}
            onSelect={setSelectedCategory}
            counts={categoryCounts}
          />
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-44">
        {!hydrated ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 rounded-ios-lg bg-ios-surface border border-ios-separator animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'inventory' ? (
          /* ===================== TAB 1: DORM INVENTORY ===================== */
          dormItems.length === 0 ? (
            <div className="mt-8 bg-ios-surface rounded-ios-lg border border-ios-separator p-6 text-center max-w-md mx-auto shadow-ios-card">
              <div className="w-14 h-14 rounded-2xl bg-ios-blue/12 text-ios-blue flex items-center justify-center mx-auto mb-4">
                <Home className="w-7 h-7" />
              </div>
              <h2 className="text-[20px] font-bold text-ios-label mb-1.5">
                Welcome to KolejManager
              </h2>
              <p className="text-[14px] text-ios-secondary leading-relaxed mb-6">
                Track what&apos;s running low in your dorm using exact counts or
                quick 4-step level bars. Low items automatically build your
                packing list for trips home.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenAdd(false)}
                  className="tap-scale w-full h-12 rounded-ios bg-ios-blue text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-sm"
                >
                  <Plus className="w-5 h-5" />
                  <span>Add Your First Item</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadStarterPack();
                    showToast('Loaded 9 dorm starter items');
                  }}
                  className="tap-scale w-full h-12 rounded-ios bg-ios-surface2 text-ios-label font-semibold text-[15px] flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-ios-blue" />
                  <span>Load Dorm Starter Pack</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Sub-header sort control */}
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[13px] font-medium text-ios-secondary">
                  Showing {filteredDormItems.length}{' '}
                  {filteredDormItems.length === 1 ? 'item' : 'items'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSortOrder((prev) =>
                      prev === 'urgency' ? 'name' : 'urgency'
                    )
                  }
                  className="tap-scale inline-flex items-center gap-1.5 text-[13px] font-semibold text-ios-blue py-1 px-2 -mr-2 rounded-lg"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>
                    {sortOrder === 'urgency' ? 'Low First' : 'A–Z'}
                  </span>
                </button>
              </div>

              {filteredDormItems.length === 0 ? (
                <div className="py-14 text-center">
                  <p className="text-[16px] font-semibold text-ios-label">
                    No matching items
                  </p>
                  <p className="text-[14px] text-ios-secondary mt-1">
                    Try another category or clear your search.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredDormItems.map((item) => (
                    <InventoryCard
                      key={item.id}
                      item={item}
                      onAdjustQuantity={adjustQuantity}
                      onSetLevel={setItemLevel}
                      onToggleManualBring={toggleManualBring}
                      onEdit={handleOpenEdit}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        ) : (
          /* ===================== TAB 2: BRING LIST ===================== */
          <div className="space-y-4">
            {/* Quick One-Off Add Bar */}
            <form
              onSubmit={handleQuickAddOneOff}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={quickOneOffName}
                onChange={(e) => setQuickOneOffName(e.target.value)}
                placeholder="Quick add one-off item (e.g. Winter coat)..."
                className="flex-1 h-12 px-4 rounded-ios bg-ios-surface border border-ios-separator text-[15px] text-ios-label placeholder:text-ios-secondary focus:outline-none focus:border-ios-blue shadow-ios-card"
              />
              <button
                type="submit"
                disabled={!quickOneOffName.trim()}
                aria-label="Add one-off item"
                className="tap-scale h-12 px-4 rounded-ios bg-ios-blue text-white font-semibold text-[15px] disabled:opacity-40 shrink-0 shadow-sm"
              >
                Add
              </button>
            </form>

            {bringListItems.length === 0 ? (
              <div className="mt-6 bg-ios-surface rounded-ios-lg border border-ios-separator p-6 text-center max-w-md mx-auto shadow-ios-card">
                <div className="w-14 h-14 rounded-2xl bg-ios-green/15 text-ios-green flex items-center justify-center mx-auto mb-4">
                  <PackageCheck className="w-7 h-7" />
                </div>
                <h2 className="text-[19px] font-bold text-ios-label mb-1">
                  Nothing to bring!
                </h2>
                <p className="text-[14px] text-ios-secondary leading-relaxed">
                  Items marked <strong>Low</strong>, <strong>Empty</strong>, or
                  below their minimum count show up here automatically. You can
                  also add one-off items above or flag any dorm item with the{' '}
                  luggage icon.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[13px] font-medium text-ios-secondary">
                    Tap items as you pack them at home
                  </span>
                  {filteredBringItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="tap-scale inline-flex items-center gap-1.5 text-[13px] font-semibold text-ios-blue py-1 px-2 -mr-2 rounded-lg"
                    >
                      <CheckCheck className="w-4 h-4" />
                      <span>
                        {filteredBringItems.every((i) => i.packed)
                          ? 'Uncheck All'
                          : 'Check All'}
                      </span>
                    </button>
                  )}
                </div>

                {filteredBringItems.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-[16px] font-semibold text-ios-label">
                      No items in this filter
                    </p>
                    <p className="text-[14px] text-ios-secondary mt-1">
                      Switch back to &ldquo;All&rdquo; to see your full packing
                      list.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredBringItems.map((item) => (
                      <BringListItem
                        key={item.id}
                        item={item}
                        onTogglePacked={togglePacked}
                        onSetBringQty={setBringQty}
                        onRemoveFromBring={handleRemoveFromBring}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* One-Tap Restock Floating Bar (Bring List tab when 1+ items checked) */}
      {activeTab === 'bring' && packedCount > 0 && (
        <div className="fixed left-0 right-0 z-30 bottom-safe-restock px-4 pointer-events-none">
          <div className="max-w-3xl mx-auto flex justify-center">
            <button
              type="button"
              onClick={handleRestock}
              className="tap-scale pointer-events-auto w-full md:w-auto md:min-w-[320px] h-14 px-6 rounded-full bg-[#34C759] dark:bg-[#30D158] text-white font-bold text-[16px] shadow-lg flex items-center justify-center gap-2.5 animate-pop-in"
            >
              <PackageCheck className="w-5 h-5" />
              <span>
                Restock Selected to Dorm ({packedCount})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Floating + Action Button (FAB) */}
      {!(activeTab === 'bring' && packedCount > 0) && (
        <div className="fixed right-4 md:right-8 z-30 bottom-safe-fab">
          <button
            type="button"
            onClick={() => handleOpenAdd(activeTab === 'bring')}
            aria-label={
              activeTab === 'inventory'
                ? 'Add new dorm item'
                : 'Add one-off item to Bring List'
            }
            className="tap-scale w-14 h-14 rounded-full bg-ios-blue text-white shadow-ios-fab flex items-center justify-center"
          >
            <Plus className="w-7 h-7" strokeWidth={2.6} />
          </button>
        </div>
      )}

      {/* Toast Notification Pill */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-50 top-4 pt-safe pointer-events-none"
        >
          <div className="px-4 py-2.5 rounded-full bg-[#1C1C1E]/95 dark:bg-[#F2F2F7]/95 text-white dark:text-black text-[14px] font-semibold shadow-lg backdrop-blur-md whitespace-nowrap animate-pop-in">
            {toastMessage}
          </div>
        </div>
      )}

      {/* Fixed iOS Frosted-Glass Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 ios-glass border-t border-ios-separator pb-safe"
        aria-label="Primary Navigation"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-2 h-[62px]">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`tap-scale flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'inventory'
                ? 'text-ios-blue'
                : 'text-ios-secondary'
            }`}
          >
            <Home
              className="w-6 h-6"
              strokeWidth={activeTab === 'inventory' ? 2.4 : 1.9}
            />
            <span className="text-[11px] font-semibold">Dorm Inventory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bring')}
            className={`tap-scale flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'bring' ? 'text-ios-blue' : 'text-ios-secondary'
            }`}
          >
            <div className="relative">
              <Luggage
                className="w-6 h-6"
                strokeWidth={activeTab === 'bring' ? 2.4 : 1.9}
              />
              {bringListItems.length > 0 && (
                <span className="absolute -top-1.5 -right-3 min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF3B30] dark:bg-[#FF453A] text-white text-[11px] font-bold flex items-center justify-center leading-none shadow-sm tabular-nums">
                  {bringListItems.length > 99 ? '99+' : bringListItems.length}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold">Bring List</span>
          </button>
        </div>
      </nav>

      {/* Add / Edit Item Bottom Sheet */}
      <ItemFormSheet
        open={itemSheetOpen}
        editingItem={editingItem}
        defaultOneOff={sheetDefaultOneOff}
        defaultCategory={
          selectedCategory === 'All' ? 'Food' : selectedCategory
        }
        onClose={() => setItemSheetOpen(false)}
        onSave={handleSaveItem}
        onDelete={(id) => {
          deleteItem(id);
          showToast('Item deleted');
        }}
      />

      {/* Cloud Sync, Room Pairing & JSON Backup Sheet */}
      <SyncSettingsSheet
        open={syncSheetOpen}
        syncConfig={syncConfig}
        activeRoomId={activeRoomId}
        syncStatus={syncStatus}
        syncError={syncError}
        lastSyncedAt={lastSyncedAt}
        items={items}
        onClose={() => setSyncSheetOpen(false)}
        onSaveSyncConfig={updateSyncConfig}
        onSyncNow={() => void syncNow(true)}
        onImportItems={importItems}
        onToast={showToast}
      />
    </div>
  );
}
