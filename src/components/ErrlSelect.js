'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * Accessible custom dropdown styled to match the Errl dark-neon glass system.
 * Avoids macOS WebKit/Chromium native <select> double-chevron and top-left text quirks.
 */
export default function ErrlSelect({
  id,
  value,
  onChange,
  options = [],
  disabled = false,
  className = '',
  ariaLabel,
  placeholder = 'Select…',
}) {
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const normalizedOptions = useMemo(
    () =>
      (Array.isArray(options) ? options : []).map((opt) => ({
        value: String(opt?.value ?? ''),
        label: String(opt?.label ?? opt?.value ?? ''),
        disabled: Boolean(opt?.disabled),
      })),
    [options],
  );

  const currentValue = String(value ?? '');
  const selectedIndex = normalizedOptions.findIndex((o) => o.value === currentValue);
  const selectedOption = selectedIndex >= 0 ? normalizedOptions[selectedIndex] : null;

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setActiveIndex(-1);
    if (restoreFocus && triggerRef.current) {
      triggerRef.current.focus();
    }
  };

  const openMenu = () => {
    if (disabled || normalizedOptions.length === 0) return;
    if (triggerRef.current && typeof window !== 'undefined') {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUp(spaceBelow < 210 && spaceAbove > 180);
    }
    const startIdx = selectedIndex >= 0 && !normalizedOptions[selectedIndex].disabled
      ? selectedIndex
      : normalizedOptions.findIndex((o) => !o.disabled);
    setActiveIndex(startIdx);
    setOpen(true);
  };

  const selectOption = (opt) => {
    if (!opt || opt.disabled) return;
    if (typeof onChange === 'function') {
      onChange(opt.value);
    }
    closeMenu(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (ev) => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target)) {
        closeMenu(false);
      }
    };
    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const moveActive = (delta) => {
    if (normalizedOptions.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < normalizedOptions.length; i += 1) {
      next = (next + delta + normalizedOptions.length) % normalizedOptions.length;
      if (!normalizedOptions[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleTriggerKeyDown = (ev) => {
    if (disabled) return;
    if (!open) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        openMenu();
      }
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      moveActive(1);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      moveActive(-1);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      const first = normalizedOptions.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      for (let i = normalizedOptions.length - 1; i >= 0; i -= 1) {
        if (!normalizedOptions[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      if (activeIndex >= 0 && normalizedOptions[activeIndex]) {
        selectOption(normalizedOptions[activeIndex]);
      } else {
        closeMenu(true);
      }
    } else if (ev.key === 'Tab') {
      closeMenu(false);
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`errl-select${className ? ` ${className}` : ''}${open ? ' is-open' : ''}${openUp ? ' is-up' : ''}${disabled ? ' is-disabled' : ''}`}
    >
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        className="errl-select__trigger"
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="errl-select__label">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          className="errl-select__chevron"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2.5 4.25L6 7.75L9.5 4.25"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className="errl-select__menu"
          aria-label={ariaLabel}
        >
          {normalizedOptions.map((opt, idx) => {
            const isSelected = opt.value === currentValue;
            const isActive = idx === activeIndex;
            return (
              <li
                key={`${opt.value}-${idx}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled || undefined}
                className={`errl-select__option${isSelected ? ' is-selected' : ''}${isActive ? ' is-active' : ''}${opt.disabled ? ' is-disabled' : ''}`}
                onMouseEnter={() => {
                  if (!opt.disabled) setActiveIndex(idx);
                }}
                onPointerDown={(ev) => {
                  ev.preventDefault();
                }}
                onClick={() => selectOption(opt)}
              >
                <span className="errl-select__option-label">{opt.label}</span>
                {isSelected ? (
                  <svg
                    className="errl-select__check"
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2.5 6.2L4.9 8.6L9.5 3.6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
