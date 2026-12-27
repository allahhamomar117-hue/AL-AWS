import { useId, useState, type KeyboardEvent } from 'react';
import { useLang } from '../hooks/useLang';

interface CustomerSelectProps {
  customers: readonly string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const CustomerSelect = ({
  customers,
  value,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  className = '',
}: CustomerSelectProps) => {
  const { tr } = useLang();
  const inputPlaceholder =
    placeholder ?? tr('ابحث عن زبون مسجل', 'Search registered customers');
  const inputId = useId();
  const listboxId = useId();
  const [query, setQuery] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const filteredCustomers = customers.filter(
    (customer) =>
      customer &&
      customer
        .toLocaleLowerCase('ar')
        .includes(query.trim().toLocaleLowerCase('ar'))
  );

  const selectCustomer = (customer: string) => {
    onChange(customer);
    setQuery(customer);
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!filteredCustomers.length) return;
      setIsOpen(true);
      const next =
        event.key === 'ArrowDown'
          ? (activeIndex + 1) % filteredCustomers.length
          : activeIndex <= 0
            ? filteredCustomers.length - 1
            : activeIndex - 1;
      setActiveIndex(next);
      document
        .getElementById(listboxId + '-' + next)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setQuery(value);
    } else if (event.key === 'Enter' && isOpen && filteredCustomers[0]) {
      event.preventDefault();
      selectCustomer(filteredCustomers[activeIndex] ?? filteredCustomers[0]);
    }
  };

  return (
    <div className="relative">
      <input
        id={inputId}
        type="search"
        role="combobox"
        aria-label={inputPlaceholder}
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? listboxId + '-' + activeIndex : undefined
        }
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-required={required}
        autoComplete="off"
        required={required}
        disabled={disabled}
        value={isOpen ? query : value}
        placeholder={inputPlaceholder}
        onFocus={() => {
          setActiveIndex(-1);
          setQuery('');
          setIsOpen(true);
        }}
        onChange={(event) => {
          const nextQuery = event.target.value;
          setActiveIndex(-1);
          setQuery(nextQuery);
          setIsOpen(true);
          if (value) onChange('');
        }}
        onBlur={() => setIsOpen(false)}
        onKeyDown={handleKeyDown}
        className={`mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800 ${className}`}
      />
      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={tr('الزبائن المسجلون', 'Registered customers')}
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {filteredCustomers.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">
              {tr('لا توجد أسماء مطابقة', 'No matching names')}
            </li>
          ) : (
            filteredCustomers.map((customer, index) => (
              <li key={`${customer}-${index}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  id={listboxId + '-' + index}
                  tabIndex={-1}
                  data-active={index === activeIndex}
                  aria-selected={value === customer}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectCustomer(customer)}
                  className="w-full rounded-md px-3 py-2 text-start text-sm text-slate-700 hover:bg-primary-50 hover:text-primary-800 data-[active=true]:bg-blue-100 data-[active=true]:text-blue-900 dark:hover:bg-slate-700 dark:hover:text-white dark:data-[active=true]:bg-blue-900 dark:data-[active=true]:text-white"
                >
                  {customer}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

export default CustomerSelect;
