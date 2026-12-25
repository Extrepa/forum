'use client';

import { useCallback, useRef } from 'react';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';

// Presentational controls for the Account "Theme & UI Studio" / "Errl Boombox"
// cards and the Browse (mobile-nav drawer) Style section. These components
// only render and call the onSelect/onToggle/onChange handlers their parents
// own — no storage keys, API payloads, or FX engines live here.

const FX_PREVIEW_LABELS = {
  still: 'Static matte',
  ambient: 'Gentle glow',
  pulse: 'Rainbow shift',
  overdrive: 'Neon tracer',
};

const FX_CAPTION_DOTS = {
  still: '#94a3b8',
  ambient: '#22d3ee',
  pulse: '#818cf8',
  overdrive: '#e879f9',
};

export function FxTierPicker({ tiers, activeId, onSelect, ariaLabel = 'Visual intensity packages' }) {
  const activeTier = tiers.find((tier) => tier.id === activeId) || null;
  return (
    <div className="errl-settings-compact">
      <div className="errl-fx-grid" role="radiogroup" aria-label={ariaLabel}>
        {tiers.map((tier) => {
          const isActive = tier.id === activeId;
          return (
            <button
              key={tier.id}
              type="button"
              className={`errl-fx-card${isActive ? ' is-active' : ''}`}
              data-fx={tier.id}
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelect(tier)}
            >
              {tier.id === 'ambient' && (
                <>
                  <span className="errl-mini-dot d1" aria-hidden="true" />
                  <span className="errl-mini-dot d2" aria-hidden="true" />
                  <span className="errl-mini-dot d3" aria-hidden="true" />
                </>
              )}
              <span className="errl-fx-card__top">
                <span className="errl-fx-card__name">{tier.label}</span>
                <span className="errl-fx-card__badge">{tier.speedTag}</span>
              </span>
              <span className="errl-fx-card__preview-label">
                {FX_PREVIEW_LABELS[tier.id] || tier.label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="errl-fx-caption">
        <span
          className="errl-fx-caption__dot"
          style={{ background: activeTier ? FX_CAPTION_DOTS[activeTier.id] : '#94a3b8' }}
          aria-hidden="true"
        />
        <span>
          {activeTier
            ? activeTier.desc
            : 'Custom mix — fine-tuned below. Pick a package to reset backdrop, border FX, and header snake together.'}
        </span>
      </div>
    </div>
  );
}

const COLOR_THEME_OPTIONS = [
  { value: 0, label: 'Rainbow', swatch: 'rainbow' },
  { value: 1, label: 'Mono', swatch: 'mono' },
  { value: 2, label: 'Neon', swatch: 'neon' },
];

export function ThemeSwatches({ value, onSelect, ariaLabel = 'Color theme' }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-swatch-row" role="radiogroup" aria-label={ariaLabel}>
        {COLOR_THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`errl-swatch-btn${value === option.value ? ' is-active' : ''}`}
            data-theme-opt={option.value}
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            <span className={`errl-swatch-circle errl-swatch-circle--${option.swatch}`} aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const AVATAR_OPTIONS = [
  { value: 'ring', label: 'Ring', sublabel: 'Clipped circle', preview: 'is-ring' },
  { value: 'glow', label: 'Glow', sublabel: 'Soft unclipped', preview: 'is-glow' },
  { value: 'minimal', label: 'Minimal', sublabel: 'Borderless', preview: 'is-minimal' },
];

export function AvatarFramePicker({
  value,
  onSelect,
  avatarSrc = null,
  username = null,
  usernameColorIndex = undefined,
  ariaLabel = 'Avatar border style',
}) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-avatar-grid" role="radiogroup" aria-label={ariaLabel}>
        {AVATAR_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`errl-avatar-opt${value === option.value ? ' is-active' : ''}`}
            data-avatar-style={option.value}
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            <span className={`errl-avatar-preview ${option.preview}`} aria-hidden="true">
              {avatarSrc ? (
                <AvatarImage
                  src={avatarSrc}
                  alt=""
                  width={36}
                  height={36}
                  className="errl-avatar-preview__img"
                />
              ) : (
                <ErrlFaceSvg className="errl-avatar-preview__svg" strokeWidth={1.6} />
              )}
            </span>
            <span className="errl-avatar-opt__text">
              <strong>{option.label}</strong>
              <span>{option.sublabel}</span>
              {username ? (
                <span className="errl-avatar-opt__user">
                  <Username
                    name={username}
                    colorIndex={usernameColorIndex}
                    href={false}
                  />
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SegmentedPills({ options, value, onSelect, ariaLabel }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-segmented" role="radiogroup" aria-label={ariaLabel}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`errl-segmented__pill${value === option.value ? ' is-active' : ''}`}
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ToggleChip({ dataToggle, title, description, stateLabel, on, onToggle, disabled = false, icon = null }) {
  return (
    <button
      type="button"
      className={`errl-settings-compact errl-toggle-chip${on ? ' is-on' : ''}`}
      data-toggle={dataToggle}
      aria-pressed={on}
      disabled={disabled}
      onClick={() => onToggle(!on)}
    >
      <span className="errl-toggle-chip__info">
        <span className="errl-toggle-chip__title">{title}</span>
        {description && <span className="errl-toggle-chip__desc">{description}</span>}
        <span className="errl-toggle-chip__state">{on ? 'On' : stateLabel || 'Off'}</span>
      </span>
      {icon && (
        <span className="errl-toggle-chip__icon" aria-hidden="true">
          {icon}
        </span>
      )}
    </button>
  );
}

export function BorderFxChips({ value, options, onSelect, ariaLabel = 'Border FX options' }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-border-chip-row" role="radiogroup" aria-label={ariaLabel}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`errl-border-chip${value === option.value ? ' is-active' : ''}`}
            data-border={option.value}
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BoomboxEqIcon() {
  return (
    <span className="errl-eq-bars" aria-hidden="true">
      <span className="errl-eq-bar" />
      <span className="errl-eq-bar" />
      <span className="errl-eq-bar" />
    </span>
  );
}

export function FxAccordionItem({
  id,
  fxKind,
  title,
  description,
  statusLabel,
  active = false,
  paused = false,
  expanded = false,
  hasControls = false,
  role,
  icon = null,
  onActivate,
  onTogglePause,
  onToggleExpand,
  children,
}) {
  const panelId = `${id}-panel`;
  const isRadio = role === 'radio';
  const showActions = active && (onTogglePause || hasControls);
  const showPanel = active && hasControls && expanded;

  const classes = [
    'errl-settings-compact',
    'errl-fx-accordion',
    active ? 'is-active' : '',
    showPanel ? 'is-expanded' : '',
    active && paused ? 'is-paused' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} data-fx-kind={fxKind}>
      <div className="errl-fx-accordion__head">
        <button
          type="button"
          className="errl-fx-accordion__trigger"
          role={isRadio ? 'radio' : undefined}
          aria-checked={isRadio ? active : undefined}
          aria-pressed={!isRadio ? active : undefined}
          onClick={onActivate}
        >
          {icon !== null && (
            <span className="errl-fx-accordion__icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <span className="errl-fx-accordion__info">
            <span className="errl-fx-accordion__title-row">
              <span className="errl-fx-accordion__title">{title}</span>
              {statusLabel && (
                <span className={`errl-fx-accordion__status${active ? (paused ? ' is-paused' : ' is-playing') : ''}`}>
                  {statusLabel}
                </span>
              )}
            </span>
            {description && <span className="errl-fx-accordion__desc">{description}</span>}
          </span>
        </button>

        {showActions && (
          <div className="errl-fx-accordion__actions">
            {onTogglePause && (
              <button
                type="button"
                className={`errl-fx-play-btn${paused ? ' is-paused' : ' is-playing'}`}
                aria-pressed={paused}
                aria-label={paused ? `Play ${title}` : `Pause ${title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePause();
                }}
              >
                <span aria-hidden="true">{paused ? '▶' : '⏸'}</span>
                <span>{paused ? 'Play' : 'Pause'}</span>
              </button>
            )}
            {hasControls && onToggleExpand && (
              <button
                type="button"
                className={`errl-fx-expand-btn${expanded ? ' is-expanded' : ''}`}
                aria-expanded={expanded}
                aria-controls={panelId}
                aria-label={`Toggle ${title} settings`}
                title={expanded ? 'Hide settings' : 'Show settings'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand();
                }}
              >
                <span className="errl-fx-expand-btn__chevron" aria-hidden="true">▾</span>
              </button>
            )}
          </div>
        )}
      </div>

      {showPanel && (
        <div
          id={panelId}
          className="errl-fx-accordion__panel"
          role="region"
          aria-label={`${title} settings`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Unified Theme & UI Studio Primitives
   - StudioCheckbox: semantic checkbox with custom SVG mask tick
   - StudioStepSlider: native <input type="range"> with JS fill
     progress and optional clickable detent stops
   - StudioKnob: accessible 270deg SVG rotary dial with pointer
     drag, wheel, keyboard arrows/Home/End/PageUp/Down, dblclick reset
   - StudioAccordion: native <details>/<summary> (no heading inside summary)
   ============================================================ */

export function StudioCheckbox({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className = '',
}) {
  return (
    <label
      htmlFor={id}
      className={`errl-studio-check${checked ? ' is-checked' : ''}${disabled ? ' is-disabled' : ''}${className ? ` ${className}` : ''}`}
    >
      <input
        id={id}
        type="checkbox"
        className="errl-studio-check__input"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="errl-studio-check__text">
        <span className="errl-studio-check__label">{label}</span>
        {description ? <span className="errl-studio-check__desc">{description}</span> : null}
      </span>
    </label>
  );
}

export function StudioStepSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  formatValue,
  steps = null,
  onChange,
  disabled = false,
  accentColor,
  valueText,
}) {
  const numMin = Number(min);
  const numMax = Number(max);
  const numVal = Number.isFinite(Number(value)) ? Number(value) : numMin;
  const clamped = Math.max(numMin, Math.min(numMax, numVal));
  const pct = numMax > numMin ? ((clamped - numMin) / (numMax - numMin)) * 100 : 0;
  const display = formatValue ? formatValue(clamped) : String(clamped);

  const sliderStyle = {
    '--slider-progress': `${pct.toFixed(2)}%`,
    ...(accentColor ? { '--slider-fill-color': accentColor } : null),
  };

  return (
    <div className={`errl-studio-slider${disabled ? ' is-disabled' : ''}`}>
      <div className="errl-studio-slider__head">
        <label htmlFor={id} className="errl-studio-slider__label">{label}</label>
        <span className="errl-studio-slider__val">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        className="errl-studio-slider__input"
        min={numMin}
        max={numMax}
        step={step}
        value={clamped}
        disabled={disabled}
        aria-valuetext={valueText || display}
        style={sliderStyle}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {Array.isArray(steps) && steps.length > 0 ? (
        <div className="errl-studio-slider__stops" role="group" aria-label={`${label} quick stops`}>
          {steps.map((s) => {
            const isActive = Math.abs(clamped - s.value) < (Number(step) / 2 + 1e-6);
            return (
              <button
                key={s.value}
                type="button"
                disabled={disabled}
                className={`errl-studio-slider__stop${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onChange(s.value)}
              >
                <span className="errl-studio-slider__stop-label">{s.label}</span>
                {s.badge ? <span className="errl-studio-slider__stop-badge">{s.badge}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function clampAndStep(raw, min, max, step) {
  const s = step > 0 ? step : 1;
  const clamped = Math.max(min, Math.min(max, raw));
  const stepped = Math.round((clamped - min) / s) * s + min;
  const decimals = (String(s).split('.')[1] || '').length;
  return Number(Math.max(min, Math.min(max, stepped)).toFixed(decimals));
}

function polarPoint(cx, cy, r, degFromTop) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const start = polarPoint(cx, cy, r, startDeg);
  const end = polarPoint(cx, cy, r, endDeg);
  const sweep = endDeg - startDeg;
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function StudioKnob({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  formatValue,
  onChange,
  accentColor = '#34e1ff',
  disabled = false,
}) {
  const dragRef = useRef(null);
  const numMin = Number(min);
  const numMax = Number(max);
  const numStep = Number(step) || 1;
  const current = clampAndStep(Number.isFinite(Number(value)) ? Number(value) : numMin, numMin, numMax, numStep);
  const norm = numMax > numMin ? (current - numMin) / (numMax - numMin) : 0;
  const startDeg = -135;
  const endDeg = 135;
  const valueDeg = startDeg + norm * (endDeg - startDeg);
  const display = formatValue ? formatValue(current) : String(current);
  const dot = polarPoint(24, 24, 13.5, valueDeg);

  const commit = useCallback(
    (nextRaw) => {
      if (disabled) return;
      const next = clampAndStep(nextRaw, numMin, numMax, numStep);
      if (next !== current) onChange(next);
    },
    [current, disabled, numMax, numMin, numStep, onChange],
  );

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startVal: current,
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || disabled) return;
    const dy = drag.startY - e.clientY;
    const dx = e.clientX - drag.startX;
    const deltaPx = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    const range = numMax - numMin;
    const next = drag.startVal + (deltaPx / 120) * range;
    commit(next);
  };

  const handlePointerUp = (e) => {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      dragRef.current = null;
    }
  };

  const handleWheel = (e) => {
    if (disabled) return;
    if (Math.abs(e.deltaY) < 1 && Math.abs(e.deltaX) < 1) return;
    e.preventDefault();
    const dir = (e.deltaY !== 0 ? -e.deltaY : e.deltaX) > 0 ? 1 : -1;
    commit(current + dir * numStep);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    const pageStep = Math.max(numStep, (numMax - numMin) / 10);
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commit(current + numStep);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commit(current - numStep);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      commit(current + pageStep);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      commit(current - pageStep);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commit(numMin);
    } else if (e.key === 'End') {
      e.preventDefault();
      commit(numMax);
    }
  };

  const handleDoubleClick = () => {
    if (disabled || defaultValue === undefined) return;
    commit(Number(defaultValue));
  };

  const trackPath = describeArc(24, 24, 18.5, startDeg, endDeg);
  const activePath = norm > 0.005 ? describeArc(24, 24, 18.5, startDeg, valueDeg) : null;

  return (
    <div className={`errl-studio-knob${disabled ? ' is-disabled' : ''}`}>
      <div
        id={id}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={numMin}
        aria-valuemax={numMax}
        aria-valuenow={current}
        aria-valuetext={display}
        aria-disabled={disabled || undefined}
        title={defaultValue !== undefined ? `${label}: ${display} (drag, scroll, arrows, double-click to reset)` : `${label}: ${display}`}
        className="errl-studio-knob__dial"
        style={{ '--knob-accent': accentColor }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onDoubleClick={handleDoubleClick}
      >
        <svg viewBox="0 0 48 48" className="errl-studio-knob__svg" aria-hidden="true">
          <path d={trackPath} className="errl-studio-knob__track" fill="none" strokeWidth="3.5" strokeLinecap="round" />
          {activePath ? (
            <path d={activePath} className="errl-studio-knob__arc" fill="none" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" />
          ) : null}
          <circle cx="24" cy="24" r="14" className="errl-studio-knob__cap" />
          <circle cx={dot.x.toFixed(2)} cy={dot.y.toFixed(2)} r="2.2" fill={accentColor} />
        </svg>
      </div>
      <span className="errl-studio-knob__label">{label}</span>
      <span className="errl-studio-knob__val">{display}</span>
    </div>
  );
}

export function StudioAccordion({ summary, badge = null, defaultOpen = false, className = '', children }) {
  return (
    <details className={`errl-studio-accordion${className ? ` ${className}` : ''}`} open={defaultOpen || undefined}>
      <summary className="errl-studio-accordion__summary">
        <span className="errl-studio-accordion__chevron" aria-hidden="true" />
        <span className="errl-studio-accordion__title">{summary}</span>
        {badge ? <span className="errl-studio-accordion__badge">{badge}</span> : null}
      </summary>
      <div className="errl-studio-accordion__body">{children}</div>
    </details>
  );
}
