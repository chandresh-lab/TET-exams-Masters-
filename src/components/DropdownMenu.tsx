import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  sublabel?: string;
  badge?: string | number;
  icon?: React.ReactNode;
  dotClass?: string;
  swatches?: [string, string, string];
  disabled?: boolean;
}

interface SelectDropdownProps<T extends string = string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  label?: string;
  labelIcon?: React.ReactNode;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  compact?: boolean;
  align?: 'left' | 'right';
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function SelectDropdown<T extends string = string>({
  value,
  options,
  onChange,
  label,
  labelIcon,
  placeholder = 'Select...',
  searchable = false,
  searchPlaceholder = 'Search...',
  compact = false,
  align = 'left',
  className = '',
  buttonClassName = '',
  menuClassName = '',
  ariaLabel,
  disabled = false,
}: SelectDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        String(opt.badge ?? '').toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    if (searchable) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, searchable]);

  const handleSelect = (opt: DropdownOption<T>) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <span className="text-[11px] font-bold text-tm-text-muted flex items-center gap-1.5 mb-1.5">
          {labelIcon}
          <span>{label}</span>
        </span>
      )}

      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || label || placeholder}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-tm-accent disabled:opacity-50 disabled:cursor-not-allowed ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-3.5 py-2 text-xs sm:text-sm'
        } ${
          isOpen
            ? 'bg-tm-surface-alt border-tm-accent text-tm-text'
            : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border text-tm-text'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.dotClass && (
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedOption.dotClass}`} />
          )}
          {selectedOption?.swatches && (
            <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
              {selectedOption.swatches.map((color, idx) => (
                <span
                  key={idx}
                  className="w-2.5 h-2.5 rounded-sm border border-black/15"
                  style={{ backgroundColor: color }}
                />
              ))}
            </span>
          )}
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="font-semibold truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.badge !== undefined && selectedOption.badge !== '' && (
            <span className="text-[11px] font-bold text-tm-accent tabular-nums">
              {selectedOption.badge}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-tm-text-muted transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-tm-accent' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          role="listbox"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-1.5 w-full min-w-[210px] rounded-xl bg-tm-surface-deep border border-tm-border shadow-2xl z-50 overflow-hidden ${menuClassName}`}
        >
          {searchable && (
            <div className="p-2 border-b border-tm-border bg-tm-surface/60">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-tm-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-tm-text placeholder:text-tm-text-muted focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-tm-text-muted">
                No matching options
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-tm-accent text-tm-accent-fg font-bold'
                        : 'text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {opt.dotClass && (
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                      )}
                      {opt.swatches && (
                        <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                          {opt.swatches.map((color, idx) => (
                            <span
                              key={idx}
                              className="w-3 h-3 rounded-sm border border-black/15"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </span>
                      )}
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-[13px] truncate leading-tight">
                          {opt.label}
                        </div>
                        {opt.sublabel && (
                          <div
                            className={`text-[10px] truncate mt-0.5 ${
                              isSelected ? 'text-tm-accent-fg/80' : 'text-tm-text-muted'
                            }`}
                          >
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge !== undefined && opt.badge !== '' && (
                        <span
                          className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded ${
                            isSelected
                              ? 'bg-black/15 text-tm-accent-fg'
                              : 'bg-tm-bg text-tm-text-muted'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export interface ActionDropdownItem {
  id: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  onClick: () => void;
  tone?: 'default' | 'accent' | 'danger';
  disabled?: boolean;
}

interface ActionDropdownProps {
  triggerLabel?: string;
  triggerIcon?: React.ReactNode;
  items: ActionDropdownItem[];
  align?: 'left' | 'right';
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
}

export const ActionDropdown: React.FC<ActionDropdownProps> = ({
  triggerLabel,
  triggerIcon,
  items,
  align = 'right',
  compact = false,
  ariaLabel = 'More actions',
  className = '',
  buttonClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-tm-accent ${
          compact ? 'min-h-[36px] px-2.5 py-1.5 text-xs' : 'min-h-[40px] px-3.5 py-2 text-xs sm:text-sm'
        } ${
          isOpen
            ? 'bg-tm-surface-alt border-tm-accent text-tm-text'
            : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border text-tm-text-soft hover:text-tm-text'
        } font-bold ${buttonClassName}`}
      >
        {triggerIcon}
        {triggerLabel && <span>{triggerLabel}</span>}
        <ChevronDown
          className={`w-3.5 h-3.5 text-tm-text-muted transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-tm-accent' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-1.5 w-56 rounded-xl bg-tm-surface-deep border border-tm-border shadow-2xl p-1.5 z-50 space-y-0.5 text-left`}
        >
          {items.map((item) => {
            const toneClass =
              item.tone === 'danger'
                ? 'text-red-700 dark:text-red-400 hover:bg-red-500/12'
                : item.tone === 'accent'
                ? 'text-tm-accent hover:bg-tm-surface-alt'
                : 'text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text';

            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setIsOpen(false);
                  item.onClick();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${toneClass}`}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <div className="min-w-0 flex-1">
                  <div className="truncate">{item.label}</div>
                  {item.sublabel && (
                    <div className="text-[10px] text-tm-text-muted truncate">{item.sublabel}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
