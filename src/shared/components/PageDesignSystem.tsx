import type { ReactNode } from 'react';

export const PAGE_SHELL_CLASS =
  'min-h-screen bg-transparent font-cairo';

export const PAGE_CONTENT_CLASS =
  'mx-auto w-full max-w-7xl space-y-4 px-3.5 pb-24 pt-4 sm:px-6 sm:pb-8';

export const PAGE_CARD_CLASS =
  'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5';

export const PAGE_SEARCH_CLASS =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

export const PAGE_PRIMARY_ACTION_CLASS =
  'flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f3d91] px-4 py-2.5 font-bold text-white shadow-sm transition hover:bg-[#0c347c] sm:w-auto';

export const PAGE_HISTORY_ACTION_CLASS =
  'flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:w-auto';

interface PageActionBarProps {
  title?: ReactNode;
  actions: ReactNode;
}

export const PageActionBar = ({ title, actions }: PageActionBarProps) => (
  <header className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
    {title}
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
      {actions}
    </div>
  </header>
);

interface PageTabItem<T extends string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
}

interface PageTabsProps<T extends string> {
  items: readonly PageTabItem<T>[];
  activeId: T | null;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}

export const PageTabs = <T extends string>({
  items,
  activeId,
  onChange,
  label,
  className = '',
}: PageTabsProps<T>) => (
  <nav
    role="tablist"
    aria-label={label}
    className={`grid grid-cols-2 gap-2.5 ${className}`}
  >
    {items.map(({ id, label: itemLabel, icon }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={activeId === id}
        onClick={() => onChange(id)}
        className={`flex h-full min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-center text-xs transition-transform duration-150 ease-out active:scale-95 sm:text-sm ${
          activeId === id
            ? 'border-[#0f3d91] bg-[#0f3d91] font-bold text-white shadow-md'
            : 'border-slate-200/90 bg-white font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        {icon}
        <span>{itemLabel}</span>
      </button>
    ))}
  </nav>
);
