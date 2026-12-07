'use client';

import {
  Apple,
  Box,
  LayoutGrid,
  Shirt,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES, FilterCategory } from '@/types/inventory';

interface CategoryPillsProps {
  selected: FilterCategory;
  onSelect: (category: FilterCategory) => void;
  counts?: Partial<Record<FilterCategory, number>>;
}

const CATEGORY_ICONS: Record<FilterCategory, React.ComponentType<{ className?: string }>> = {
  All: LayoutGrid,
  Food: Apple,
  Toiletries: Sparkles,
  Clothes: Shirt,
  Other: Box,
};

export function CategoryPills({
  selected,
  onSelect,
  counts,
}: CategoryPillsProps) {
  return (
    <div
      className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 -mx-4 px-4"
      role="tablist"
      aria-label="Filter by category"
    >
      {CATEGORIES.map((category) => {
        const Icon = CATEGORY_ICONS[category];
        const isActive = selected === category;
        const count = counts?.[category];

        return (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(category)}
            className={`tap-scale shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[14px] font-medium transition-colors ${
              isActive
                ? 'bg-ios-blue text-white shadow-sm'
                : 'bg-ios-surface text-ios-label border border-ios-separator'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{category}</span>
            {typeof count === 'number' && (
              <span
                className={`text-[12px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-ios-surface2 text-ios-secondary'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
