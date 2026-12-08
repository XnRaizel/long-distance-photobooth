import type { ReactNode } from 'react';

export type Tab<T extends string> = { id: T; label: string; icon?: ReactNode };

/** Segmented tab bar; scrolls horizontally on narrow screens. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: Tab<T>[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-full bg-ink/[0.06] p-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === value}
          onClick={() => onChange(t.id)}
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider transition sm:px-3.5 sm:text-xs ${t.id === value ? 'bg-white text-ink shadow-sm' : 'text-ink/55 hover:text-ink'}`}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
