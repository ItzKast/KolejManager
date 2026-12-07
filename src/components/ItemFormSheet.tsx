'use client';

import { useEffect, useState } from 'react';
import {
  Gauge,
  Hash,
  Luggage,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMMON_UNITS,
  InventoryItem,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemLevel,
  LEVEL_META,
  LEVEL_ORDER,
  NewItemInput,
  TrackingMode,
} from '@/types/inventory';

interface ItemFormSheetProps {
  open: boolean;
  editingItem: InventoryItem | null;
  defaultOneOff?: boolean;
  defaultCategory?: ItemCategory;
  onClose: () => void;
  onSave: (data: NewItemInput, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

export function ItemFormSheet({
  open,
  editingItem,
  defaultOneOff = false,
  defaultCategory = 'Food',
  onClose,
  onSave,
  onDelete,
}: ItemFormSheetProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>(defaultCategory);
  const [trackingMode, setTrackingMode] = useState<TrackingMode>('level');
  const [quantity, setQuantity] = useState(2);
  const [unit, setUnit] = useState('pcs');
  const [minThreshold, setMinThreshold] = useState(2);
  const [level, setLevel] = useState<ItemLevel>('full');
  const [manualBring, setManualBring] = useState(false);
  const [isOneOff, setIsOneOff] = useState(false);
  const [bringQty, setBringQty] = useState(1);
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setTrackingMode(editingItem.tracking_mode);
      setQuantity(editingItem.quantity);
      setUnit(editingItem.unit);
      setMinThreshold(editingItem.min_threshold);
      setLevel(editingItem.level);
      setManualBring(editingItem.manual_bring);
      setIsOneOff(editingItem.is_one_off);
      setBringQty(editingItem.bring_qty);
      setNotes(editingItem.notes);
    } else {
      setName('');
      setCategory(defaultCategory);
      setTrackingMode(defaultOneOff ? 'count' : 'level');
      setQuantity(defaultOneOff ? 0 : 2);
      setUnit('pcs');
      setMinThreshold(2);
      setLevel('full');
      setManualBring(false);
      setIsOneOff(defaultOneOff);
      setBringQty(1);
      setNotes('');
    }
  }, [open, editingItem, defaultOneOff, defaultCategory]);

  // Prevent background page scrolling while sheet is visible
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const canSubmit = name.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSave(
      {
        name: name.trim(),
        category,
        tracking_mode: trackingMode,
        quantity,
        unit: unit.trim() || 'pcs',
        min_threshold: minThreshold,
        level,
        manual_bring: manualBring,
        is_one_off: isOneOff,
        bring_qty: bringQty,
        notes: notes.trim(),
      },
      editingItem?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? 'Edit item' : 'Add item'}
    >
      <div
        className="w-full md:max-w-lg bg-ios-bg md:rounded-ios-sheet rounded-t-ios-sheet shadow-ios-sheet max-h-[92dvh] flex flex-col overflow-hidden animate-slide-up md:animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* iOS Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="w-10 h-1.5 rounded-full bg-ios-tertiary/60" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ios-separator">
          <button
            type="button"
            onClick={onClose}
            className="text-[16px] text-ios-blue font-normal px-1 py-1 min-h-[40px] flex items-center"
          >
            Cancel
          </button>
          <h2 className="text-[17px] font-semibold text-ios-label">
            {editingItem
              ? 'Edit Item'
              : isOneOff
                ? 'One-Off Bring Item'
                : 'New Dorm Item'}
          </h2>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="text-[16px] text-ios-blue font-semibold px-1 py-1 min-h-[40px] flex items-center disabled:opacity-35"
          >
            Save
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto px-4 py-4 space-y-5 pb-8 pb-safe"
        >
          {/* Name & Notes Group */}
          <div className="bg-ios-surface rounded-ios-lg border border-ios-separator overflow-hidden divide-y divide-ios-separator">
            <div className="px-4 py-3">
              <label
                htmlFor="item-name"
                className="block text-[12px] font-medium text-ios-secondary mb-1"
              >
                Item Name
              </label>
              <input
                id="item-name"
                type="text"
                autoFocus={!editingItem}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  isOneOff
                    ? 'e.g. Winter jacket, HDMI cable'
                    : 'e.g. Toothpaste, T-Shirts, Coffee'
                }
                className="w-full bg-transparent text-[17px] text-ios-label placeholder:text-ios-tertiary focus:outline-none"
              />
            </div>

            <div className="px-4 py-3">
              <label
                htmlFor="item-notes"
                className="block text-[12px] font-medium text-ios-secondary mb-1"
              >
                Notes (optional)
              </label>
              <input
                id="item-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brand, flavor, size, or reminder..."
                className="w-full bg-transparent text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none"
              />
            </div>
          </div>

          {/* Category Picker */}
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary px-1 mb-2">
              Category
            </p>
            <div className="grid grid-cols-4 gap-2">
              {ITEM_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`tap-scale h-11 rounded-ios text-[14px] font-semibold border transition-colors ${
                      active
                        ? 'bg-ios-blue text-white border-ios-blue shadow-sm'
                        : 'bg-ios-surface text-ios-label border-ios-separator'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* One-off toggle for new items */}
          {!editingItem && (
            <div className="bg-ios-surface rounded-ios-lg border border-ios-separator px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-medium text-ios-label">
                  One-off Bring List item
                </p>
                <p className="text-[12px] text-ios-secondary">
                  Only for this trip home — cleared once packed &amp; restocked
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isOneOff}
                onClick={() => setIsOneOff((prev) => !prev)}
                className={`relative inline-flex h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${
                  isOneOff ? 'bg-ios-green' : 'bg-ios-surface2'
                }`}
              >
                <span
                  className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow transform transition-transform mt-[2px] ${
                    isOneOff ? 'translate-x-[22px]' : 'translate-x-[2px]'
                  }`}
                />
              </button>
            </div>
          )}

          {/* Tracking Mode Selector (for Dorm Inventory items) */}
          {!isOneOff ? (
            <>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary px-1 mb-2">
                  Tracking Mode
                </p>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-ios bg-ios-surface2">
                  <button
                    type="button"
                    onClick={() => setTrackingMode('level')}
                    className={`h-11 rounded-[10px] text-[14px] font-semibold flex items-center justify-center gap-2 transition-all ${
                      trackingMode === 'level'
                        ? 'bg-ios-surface text-ios-label shadow-sm'
                        : 'text-ios-secondary'
                    }`}
                  >
                    <Gauge className="w-4 h-4" />
                    <span>Amount / Level</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrackingMode('count')}
                    className={`h-11 rounded-[10px] text-[14px] font-semibold flex items-center justify-center gap-2 transition-all ${
                      trackingMode === 'count'
                        ? 'bg-ios-surface text-ios-label shadow-sm'
                        : 'text-ios-secondary'
                    }`}
                  >
                    <Hash className="w-4 h-4" />
                    <span>Exact Count</span>
                  </button>
                </div>
              </div>

              {trackingMode === 'level' ? (
                <div className="bg-ios-surface rounded-ios-lg border border-ios-separator p-4">
                  <p className="text-[14px] font-medium text-ios-label mb-3">
                    Current Amount Level
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {LEVEL_ORDER.map((lvl) => {
                      const meta = LEVEL_META[lvl];
                      const active = level === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevel(lvl)}
                          className={`tap-scale p-3 rounded-ios border text-left transition-all ${
                            active
                              ? `${meta.activePillClass} border-transparent`
                              : 'bg-ios-bg border-ios-separator text-ios-label'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                active ? 'bg-white' : meta.dotClass
                              }`}
                            />
                            <span className="text-[14px] font-semibold">
                              {meta.label}
                            </span>
                          </div>
                          <p
                            className={`text-[12px] mt-0.5 pl-4 ${
                              active ? 'text-white/85' : 'text-ios-secondary'
                            }`}
                          >
                            {meta.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-ios-surface rounded-ios-lg border border-ios-separator divide-y divide-ios-separator">
                  {/* Current Quantity */}
                  <div className="px-4 py-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[15px] font-medium text-ios-label">
                        Current Quantity
                      </p>
                      <p className="text-[12px] text-ios-secondary">
                        How many are in your dorm now
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                        className="tap-scale w-10 h-10 rounded-full bg-ios-surface2 flex items-center justify-center text-ios-label"
                      >
                        <Minus className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                      <span className="w-10 text-center text-[18px] font-bold tabular-nums text-ios-label">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="tap-scale w-10 h-10 rounded-full bg-ios-blue text-white flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>

                  {/* Minimum Threshold */}
                  <div className="px-4 py-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[15px] font-medium text-ios-label">
                        Minimum Threshold
                      </p>
                      <p className="text-[12px] text-ios-secondary">
                        {minThreshold === 0
                          ? 'Auto-warning disabled'
                          : `Auto-add to Bring List when < ${minThreshold}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setMinThreshold((m) => Math.max(0, m - 1))}
                        className="tap-scale w-10 h-10 rounded-full bg-ios-surface2 flex items-center justify-center text-ios-label"
                      >
                        <Minus className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                      <span className="w-10 text-center text-[18px] font-bold tabular-nums text-ios-label">
                        {minThreshold}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMinThreshold((m) => m + 1)}
                        className="tap-scale w-10 h-10 rounded-full bg-ios-surface2 flex items-center justify-center text-ios-label"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>

                  {/* Unit Picker */}
                  <div className="px-4 py-3.5">
                    <p className="text-[14px] font-medium text-ios-label mb-2">
                      Unit Label
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMON_UNITS.map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnit(u)}
                          className={`px-3 h-8 rounded-full text-[13px] font-medium transition-colors ${
                            unit === u
                              ? 'bg-ios-blue text-white'
                              : 'bg-ios-bg text-ios-secondary border border-ios-separator'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Manual Bring Toggle */}
              <div className="bg-ios-surface rounded-ios-lg border border-ios-separator px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-ios-purple/15 text-ios-purple flex items-center justify-center shrink-0">
                    <Luggage className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-medium text-ios-label">
                      Bring next time
                    </p>
                    <p className="text-[12px] text-ios-secondary">
                      Pin this item to your Bring List manually
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={manualBring}
                  onClick={() => setManualBring((prev) => !prev)}
                  className={`relative inline-flex h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${
                    manualBring ? 'bg-ios-purple' : 'bg-ios-surface2'
                  }`}
                >
                  <span
                    className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow transform transition-transform mt-[2px] ${
                      manualBring ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>
            </>
          ) : (
            /* One-off quantity selector */
            <div className="bg-ios-surface rounded-ios-lg border border-ios-separator px-4 py-3.5 flex items-center justify-between">
              <div>
                <p className="text-[15px] font-medium text-ios-label">
                  Quantity to bring
                </p>
                <p className="text-[12px] text-ios-secondary">
                  Appears right away in your Bring List
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setBringQty((q) => Math.max(1, q - 1))}
                  className="tap-scale w-10 h-10 rounded-full bg-ios-surface2 flex items-center justify-center text-ios-label"
                >
                  <Minus className="w-4 h-4" strokeWidth={2.5} />
                </button>
                <span className="w-10 text-center text-[18px] font-bold tabular-nums text-ios-label">
                  {bringQty}
                </span>
                <button
                  type="button"
                  onClick={() => setBringQty((q) => q + 1)}
                  className="tap-scale w-10 h-10 rounded-full bg-ios-blue text-white flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          )}

          {/* Delete button when editing */}
          {editingItem && onDelete && (
            <div className="pt-1">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="tap-scale w-full h-12 rounded-ios bg-ios-surface border border-ios-separator text-ios-red font-semibold text-[15px] flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Item</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="tap-scale flex-1 h-12 rounded-ios bg-ios-surface border border-ios-separator text-ios-label font-semibold text-[15px] flex items-center justify-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    <span>Keep</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingItem.id);
                      onClose();
                    }}
                    className="tap-scale flex-1 h-12 rounded-ios bg-ios-red text-white font-semibold text-[15px] flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Confirm Delete</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
