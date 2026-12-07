'use client';

import {
  AlertTriangle,
  Luggage,
  Minus,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  formatCountUnit,
  InventoryItem,
  isItemAutoLow,
  ItemLevel,
  LEVEL_META,
  LEVEL_ORDER,
} from '@/types/inventory';

interface InventoryCardProps {
  item: InventoryItem;
  onAdjustQuantity: (id: string, delta: number) => void;
  onSetLevel: (id: string, level: ItemLevel) => void;
  onToggleManualBring: (id: string) => void;
  onEdit: (item: InventoryItem) => void;
}

export function InventoryCard({
  item,
  onAdjustQuantity,
  onSetLevel,
  onToggleManualBring,
  onEdit,
}: InventoryCardProps) {
  const autoLow = isItemAutoLow(item);
  const isOut =
    (item.tracking_mode === 'level' && item.level === 'empty') ||
    (item.tracking_mode === 'count' && item.quantity === 0);

  return (
    <article
      className={`bg-ios-surface rounded-ios-lg p-4 shadow-ios-card border transition-colors ${
        isOut
          ? 'border-[#FF3B30]/40 dark:border-[#FF453A]/45'
          : autoLow
            ? 'border-[#FF9500]/40 dark:border-[#FF9F0A]/45'
            : 'border-ios-separator'
      }`}
    >
      {/* Top Row: Title, Category, Flag & Edit */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={() => onEdit(item)}
          className="text-left flex-1 min-w-0 group"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[17px] font-semibold leading-snug text-ios-label truncate">
              {item.name}
            </h3>
            {autoLow && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  isOut
                    ? 'bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/20 dark:text-[#FF453A]'
                    : 'bg-[#FF9500]/15 text-[#C96B00] dark:bg-[#FF9F0A]/20 dark:text-[#FF9F0A]'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                {isOut ? 'Out' : 'Low'}
              </span>
            )}
            {item.manual_bring && !autoLow && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-ios-purple/15 text-ios-purple">
                Bring
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-0.5 text-[13px] text-ios-secondary">
            <span>{item.category}</span>
            {item.notes && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{item.notes}</span>
              </>
            )}
          </div>
        </button>

        {/* Action buttons: Bring Flag + Edit (44px accessible hit areas) */}
        <div className="flex items-center gap-1 shrink-0 -mr-1.5 -mt-1">
          <button
            type="button"
            onClick={() => onToggleManualBring(item.id)}
            aria-label={
              item.manual_bring
                ? `Remove ${item.name} from bring next time`
                : `Flag ${item.name} to bring next time`
            }
            aria-pressed={item.manual_bring}
            title={item.manual_bring ? 'Flagged to bring next time' : 'Bring next time'}
            className={`tap-scale w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
              item.manual_bring
                ? 'bg-ios-purple/15 text-ios-purple'
                : 'text-ios-tertiary hover:text-ios-secondary hover:bg-ios-surface2/60'
            }`}
          >
            <Luggage className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.name}`}
            className="tap-scale w-10 h-10 rounded-full flex items-center justify-center text-ios-tertiary hover:text-ios-secondary hover:bg-ios-surface2/60 transition-colors"
          >
            <Pencil className="w-[17px] h-[17px]" />
          </button>
        </div>
      </div>

      {/* Mode Controls */}
      {item.tracking_mode === 'count' ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-[22px] font-bold tracking-tight text-ios-label tabular-nums leading-none">
              {formatCountUnit(item.quantity, item.unit)}
            </div>
            <p className="text-[12px] text-ios-secondary mt-1">
              {item.min_threshold > 0 ? (
                <span className={autoLow ? 'text-ios-orange font-medium' : ''}>
                  Warn when &lt; {item.min_threshold}
                </span>
              ) : (
                'No min alert'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAdjustQuantity(item.id, -1)}
              disabled={item.quantity <= 0}
              aria-label={`Decrease ${item.name}`}
              className="tap-scale w-11 h-11 rounded-full bg-ios-surface2 text-ios-label flex items-center justify-center disabled:opacity-35"
            >
              <Minus className="w-5 h-5" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => onAdjustQuantity(item.id, 1)}
              aria-label={`Increase ${item.name}`}
              className="tap-scale w-11 h-11 rounded-full bg-ios-blue text-white flex items-center justify-center shadow-sm"
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      ) : (
        <div className="pt-0.5">
          <div className="flex items-center justify-between mb-2">
            <div className="inline-flex items-center gap-1.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${LEVEL_META[item.level].dotClass}`}
              />
              <span className="text-[13px] font-medium text-ios-label">
                {LEVEL_META[item.level].label}
              </span>
            </div>
            <span className="text-[12px] text-ios-secondary">
              {LEVEL_META[item.level].description}
            </span>
          </div>

          {/* 4-Step iOS Segmented Level Selector */}
          <div
            className="grid grid-cols-4 gap-1.5 p-1 rounded-[12px] bg-ios-bg"
            role="radiogroup"
            aria-label={`Amount level for ${item.name}`}
          >
            {LEVEL_ORDER.map((lvl) => {
              const meta = LEVEL_META[lvl];
              const active = item.level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSetLevel(item.id, lvl)}
                  className={`tap-scale h-10 rounded-[9px] text-[13px] font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    active
                      ? meta.activePillClass
                      : 'text-ios-secondary hover:text-ios-label'
                  }`}
                >
                  {!active && (
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                  )}
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
