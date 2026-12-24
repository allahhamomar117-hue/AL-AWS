import type { ReactNode } from 'react';

export const PAGE_SHELL_CLASS = 'min-w-0 bg-transparent font-cairo';

export const PAGE_CONTENT_CLASS =
  'mx-auto w-full max-w-7xl space-y-4 sm:space-y-5';

export const PAGE_CARD_CLASS = 'ui-stat-card';

export const PAGE_SEARCH_CLASS = 'ui-input';

export const PAGE_PRIMARY_ACTION_CLASS =
  'ui-button ui-button-primary w-full sm:w-auto';

export const PAGE_HISTORY_ACTION_CLASS =
  'ui-button ui-button-secondary w-full sm:w-auto';

interface PageActionBarProps {
  title?: ReactNode;
  actions: ReactNode;
}

export const PageActionBar = ({ title, actions }: PageActionBarProps) => (
  <header className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
    {title}
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-wrap sm:flex-row sm:items-center">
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
    className={`grid min-w-0 grid-cols-2 gap-2.5 ${className}`}
  >
    {items.map(({ id, label: itemLabel, icon }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={activeId === id}
        onClick={() => onChange(id)}
        className={`flex min-w-0 h-full min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-center text-xs transition-transform duration-150 ease-out active:scale-95 sm:text-sm ${
          activeId === id
            ? 'border-brand bg-brand font-bold text-white shadow-md'
            : 'border-slate-200/90 bg-white font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        {icon}
        <span className="min-w-0 wrap-anywhere leading-relaxed">
          {itemLabel}
        </span>
      </button>
    ))}
  </nav>
);
