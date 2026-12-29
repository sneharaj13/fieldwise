import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

export interface CheckboxDropdownOption<T extends string> {
  value: T;
  label: string;
}

export interface CheckboxDropdownProps<T extends string> {
  options: CheckboxDropdownOption<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
  /** Shown on the closed trigger when nothing is checked (means “all”). */
  summaryEmpty: string;
  maxPanelHeight?: string;
  className?: string;
}

export function CheckboxDropdown<T extends string>({
  options,
  selected,
  onChange,
  summaryEmpty,
  maxPanelHeight = '14rem',
  className = '',
}: CheckboxDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const labelByValue = useMemo(() => {
    const m = new Map<T, string>();
    for (const o of options) m.set(o.value, o.label);
    return m;
  }, [options]);

  const summary = useMemo(() => {
    if (selected.length === 0) return summaryEmpty;
    if (selected.length === 1) {
      return labelByValue.get(selected[0]) ?? selected[0];
    }
    return `${selected.length} selected`;
  }, [selected, summaryEmpty, labelByValue]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = useCallback(
    (value: T, checked: boolean) => {
      if (checked) onChange([...selected, value]);
      else onChange(selected.filter((v) => v !== value));
    },
    [selected, onChange],
  );

  return (
    <div className={`checkbox-dropdown ${className}`.trim()} ref={rootRef}>
      <button
        type="button"
        className="checkbox-dropdown-trigger"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={panelId}
        title="Open list and tick what to include. No ticks = show all."
        onClick={() => setOpen((o) => !o)}
      >
        <span className="checkbox-dropdown-summary">{summary}</span>
        <span className="checkbox-dropdown-chevron" aria-hidden>
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open ? (
        <div
          id={panelId}
          className="checkbox-dropdown-panel"
          role="group"
          style={{ maxHeight: maxPanelHeight }}
        >
          {options.map((o) => (
            <label key={o.value} className="checkbox-dropdown-row">
              <input
                type="checkbox"
                checked={selected.includes(o.value)}
                onChange={(e) => toggle(o.value, e.target.checked)}
              />
              <span className="checkbox-dropdown-row-label">{o.label}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
