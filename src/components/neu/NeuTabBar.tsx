import type { ReactNode } from 'react';

export interface NeuTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export interface NeuTabBarProps<T extends string = string> {
  items: NeuTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}

export function NeuTabBar<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel = 'Pilihan tab',
}: NeuTabBarProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="neu-raised-sm rounded-2xl p-1.5 flex items-center gap-1.5 overflow-x-auto"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={[
              'min-h-[48px] flex-1 px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-150',
              isActive
                ? 'neu-inset-sm bg-[#D7E1DB] text-[#0F6B53] border-b-2 border-[#0F6B53]'
                : 'text-[#4F6158] hover:text-[#1F2D27] hover:bg-[#D7E1DB]/50',
            ].join(' ')}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
