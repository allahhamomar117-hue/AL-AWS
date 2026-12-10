import { useEffect, useId, useState, type KeyboardEvent } from 'react';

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
  placeholder = 'ابحث عن زبون مسجل',
  disabled = false,
  required = false,
  className = '',
}: CustomerSelectProps) => {
  const inputId = useId();
  const listboxId = useId();
  const [query, setQuery] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const filteredCustomers = customers.filter((customer) =>
    customer
      .toLocaleLowerCase('ar')
      .includes(query.trim().toLocaleLowerCase('ar'))
  );

  useEffect(() => {
    if (!isOpen) setQuery(value);
  }, [isOpen, value]);

  const selectCustomer = (customer: string) => {
    onChange(customer);
    setQuery(customer);
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      setQuery(value);
    } else if (event.key === 'Enter' && isOpen && filteredCustomers[0]) {
      event.preventDefault();
      selectCustomer(filteredCustomers[0]);
    }
  };

  return (
    <div className="relative">
      <input
        id={inputId}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-required={required}
        autoComplete="off"
        required={required}
        disabled={disabled}
        value={isOpen ? query : value}
        placeholder={placeholder}
        onFocus={() => {
          setQuery('');
          setIsOpen(true);
        }}
        onChange={(event) => {
          const nextQuery = event.target.value;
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
          aria-label="الزبائن المسجلون"
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {filteredCustomers.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">
              لا توجد أسماء مطابقة
            </li>
          ) : (
            filteredCustomers.map((customer, index) => (
              <li key={`${customer}-${index}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={value === customer}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectCustomer(customer)}
                  className="w-full rounded-md px-3 py-2 text-start text-sm text-slate-700 hover:bg-primary-50 hover:text-primary-800"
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
