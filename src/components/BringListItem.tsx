'use client';

import { Check, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  formatCountUnit,
  getSuggestedBringQty,
  InventoryItem,
  isItemAutoLow,
  LEVEL_META,
} from '@/types/inventory';

interface BringListItemProps {
  item: InventoryItem;
  onTogglePacked: (id: string) => void;
  onSetBringQty: (id: string, qty: number) => void;
  onRemoveFromBring: (item: InventoryItem) => void;
}

export function BringListItem({
  item,
  onTogglePacked,
  onSetBringQty,
  onRemoveFromBring,
}: BringListItemProps) {
  const autoLow = isItemAutoLow(item);
  const bringQty = getSuggestedBringQty(item);
  const showQtyStepper = item.tracking_mode === 'count';

  let statusLabel = 'Flagged';
  let statusClass = 'bg-ios-purple/15 text-ios-purple';

  if (item.is_one_off) {
    statusLabel = 'One-off';
    statusClass = 'bg-ios-blue/15 text-ios-blue';
  } else if (item.tracking_mode === 'level' && autoLow) {
    statusLabel = LEVEL_META[item.level].label;
    statusClass = LEVEL_META[item.level].badgeClass;
  } else if (item.tracking_mode === 'count' && autoLow) {
    statusLabel =
      item.quantity === 0
        ? `Empty (min ${item.min_threshold})`
        : `${formatCountUnit(item.quantity, item.unit)} left (min ${item.min_threshold})`;
    statusClass =
      item.quantity === 0
        ? 'bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/20 dark:text-[#FF453A]'
        : 'bg-[#FF9500]/15 text-[#C96B00] dark:bg-[#FF9F0A]/20 dark:text-[#FF9F0A]';
  }

  return (
    <div
      className={`bg-ios-surface rounded-ios-lg p-3.5 shadow-ios-card border transition-all ${
        item.packed
          ? 'border-[#34C759]/40 dark:border-[#30D158]/40 opacity-80'
          : 'border-ios-separator'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Large 44px touch target checkbox */}
        <button
          type="button"
          onClick={() => onTogglePacked(item.id)}
          aria-label={
            item.packed
              ? `Uncheck ${item.name}`
              : `Mark ${item.name} as packed`
          }
          aria-pressed={item.packed}
          className="tap-scale -ml-1 -mt-0.5 w-11 h-11 rounded-full flex items-center justify-center shrink-0"
        >
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all ${
              item.packed
                ? 'bg-[#34C759] dark:bg-[#30D158] border-[#34C759] dark:border-[#30D158] text-white scale-105'
                : 'border-ios-tertiary bg-transparent'
            }`}
          >
            {item.packed && <Check className="w-4 h-4" strokeWidth={3} />}
          </span>
        </button>

        {/* Item details */}
        <div
          className="flex-1 min-w-0 pt-0.5 cursor-pointer"
          onClick={() => onTogglePacked(item.id)}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <h3
              className={`text-[16px] font-semibold leading-snug transition-colors ${
                item.packed
                  ? 'line-through text-ios-secondary'
                  : 'text-ios-label'
              }`}
            >
              {item.name}
            </h3>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusClass}`}
            >
              {statusLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1 text-[13px] text-ios-secondary">
            <span>{item.category}</span>
            {item.notes && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{item.notes}</span>
              </>
            )}
          </div>
        </div>

        {/* Dismiss manual flag or delete one-off item */}
        {(item.is_one_off || (item.manual_bring && !autoLow)) && (
          <button
            type="button"
            onClick={() => onRemoveFromBring(item)}
            aria-label={
              item.is_one_off
                ? `Delete one-off item ${item.name}`
                : `Unflag ${item.name}`
            }
            className="tap-scale w-9 h-9 rounded-full flex items-center justify-center text-ios-tertiary hover:text-ios-red hover:bg-ios-red/10 shrink-0"
          >
            {item.is_one_off ? (
              <Trash2 className="w-4 h-4" />
            ) : (
              <X className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Quantity to bring stepper for Count items */}
      {showQtyStepper && (
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-ios-separator pl-11">
          <span className="text-[13px] text-ios-secondary">
            Pack from home
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetBringQty(item.id, bringQty - 1)}
              disabled={bringQty <= 1}
              aria-label={`Decrease quantity to bring for ${item.name}`}
              className="tap-scale w-9 h-9 rounded-full bg-ios-surface2 text-ios-label flex items-center justify-center disabled:opacity-35"
            >
              <Minus className="w-4 h-4" strokeWidth={2.5} />
            </button>
            <span className="min-w-[4.5rem] text-center text-[14px] font-semibold text-ios-label tabular-nums">
              +{formatCountUnit(bringQty, item.unit)}
            </span>
            <button
              type="button"
              onClick={() => onSetBringQty(item.id, bringQty + 1)}
              aria-label={`Increase quantity to bring for ${item.name}`}
              className="tap-scale w-9 h-9 rounded-full bg-ios-blue/15 text-ios-blue flex items-center justify-center"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
