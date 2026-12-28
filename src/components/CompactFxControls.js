'use client';

import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import { USERNAME_COLOR_PALETTE } from '../lib/usernameColor';
import { useSliderGroupLocked } from './MobileSliderGuard';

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

export function DefaultDot({ label = 'Default' }) {
  return <span className="errl-default-dot" title={label} aria-label={label} />;
}

export function ThemeSwatches({ value, onSelect, defaultValue = 0, neonColor = '#34e1ff', ariaLabel = 'Color theme' }) {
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
            title={option.value === defaultValue ? `${option.label} (Default)` : option.label}
            onClick={() => onSelect(option.value)}
          >
            <span
              className={`errl-swatch-circle errl-swatch-circle--${option.swatch}`}
              style={option.swatch === 'neon' ? { '--neon-swatch-color': neonColor || '#34e1ff' } : undefined}
              aria-hidden="true"
            />
            <span className="errl-swatch-label">{option.label}</span>
            {option.value === defaultValue ? <DefaultDot /> : null}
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

const AVATAR_COLOR_SWATCHES = [
  { hex: USERNAME_COLOR_PALETTE[0], label: 'Cyan' },
  { hex: USERNAME_COLOR_PALETTE[1], label: 'Pink' },
  { hex: USERNAME_COLOR_PALETTE[2], label: 'Yellow' },
  { hex: USERNAME_COLOR_PALETTE[3], label: 'Green' },
  { hex: USERNAME_COLOR_PALETTE[4], label: 'Orange' },
  { hex: USERNAME_COLOR_PALETTE[5], label: 'Purple' },
  { hex: USERNAME_COLOR_PALETTE[6], label: 'Light Blue' },
  { hex: USERNAME_COLOR_PALETTE[7], label: 'Lime' },
];

export function AvatarFramePicker({
  value,
  onSelect,
  defaultValue = 'glow',
  avatarSrc = null,
  username = null,
  usernameColorIndex = undefined,
  frameColor = null,
  selectedColor = null,
  usernameColorHex = '#34e1ff',
  onColorSelect = null,
  ariaLabel = 'Avatar border style',
}) {
  const normalizedSelected = typeof selectedColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(selectedColor)
    ? selectedColor.toLowerCase()
    : null;
  const resolvedFrameColor = frameColor || normalizedSelected || usernameColorHex || '#34e1ff';
  const isCustomColor = Boolean(
    normalizedSelected && !AVATAR_COLOR_SWATCHES.some((swatch) => swatch.hex.toLowerCase() === normalizedSelected)
  );
  const showColorPicker = typeof onColorSelect === 'function' && value !== 'minimal';

  return (
    <div className="errl-settings-compact" style={{ '--avatar-frame-color': resolvedFrameColor }}>
      <div className="errl-avatar-grid" role="radiogroup" aria-label={ariaLabel}>
        {AVATAR_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`errl-avatar-opt${value === option.value ? ' is-active' : ''}`}
            data-avatar-style={option.value}
            role="radio"
            aria-checked={value === option.value}
            title={option.value === defaultValue ? `${option.sublabel} (Default)` : option.sublabel}
            onClick={() => onSelect(option.value)}
          >
            <span className={`errl-avatar-preview ${option.preview}`} aria-hidden="true">
              {avatarSrc ? (
                <AvatarImage
                  src={avatarSrc}
                  alt=""
                  width={28}
                  height={28}
                  className="errl-avatar-preview__img"
                />
              ) : (
                <ErrlFaceSvg className="errl-avatar-preview__svg" strokeWidth={1.6} />
              )}
            </span>
            <span className="errl-avatar-opt__text">
              <strong className="errl-avatar-opt__title">
                {option.label}
                {option.value === defaultValue ? <DefaultDot /> : null}
              </strong>
              <span className="errl-avatar-opt__sub">{option.sublabel}</span>
            </span>
          </button>
        ))}
      </div>
      {showColorPicker ? (
        <div className="errl-avatar-color-bar">
          <div className="errl-avatar-color-bar__head">
            <span className="errl-avatar-color-bar__title">
              <span>{value === 'ring' ? 'Ring color' : 'Glow color'}</span>
              {normalizedSelected ? (
                <span className="errl-avatar-color-bar__value">
                  <span
                    className="errl-avatar-color-bar__dot"
                    style={{ background: resolvedFrameColor, boxShadow: `0 0 8px ${resolvedFrameColor}` }}
                    aria-hidden="true"
                  />
                  <span>{normalizedSelected.toUpperCase()}</span>
                </span>
              ) : null}
            </span>
            <button
              type="button"
              className={`errl-avatar-color-auto${!normalizedSelected ? ' is-active' : ''}`}
              aria-pressed={!normalizedSelected}
              title="Match your current username color"
              onClick={() => onColorSelect(null)}
            >
              <span
                className="errl-avatar-color-bar__dot"
                style={{ background: usernameColorHex || '#34e1ff' }}
                aria-hidden="true"
              />
              <span>Match username</span>
            </button>
          </div>
          <div
            className="errl-avatar-color-bar__swatches"
            role="radiogroup"
            aria-label={value === 'ring' ? 'Avatar ring color' : 'Avatar glow color'}
          >
            {AVATAR_COLOR_SWATCHES.map((swatch) => {
              const hex = swatch.hex.toLowerCase();
              const isActive = normalizedSelected === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  className={`errl-avatar-color-swatch${isActive ? ' is-active' : ''}`}
                  role="radio"
                  aria-checked={isActive}
                  aria-label={swatch.label}
                  title={swatch.label}
                  style={{ '--swatch-color': swatch.hex }}
                  onClick={() => onColorSelect(hex)}
                />
              );
            })}
            <label
              className={`errl-avatar-color-custom${isCustomColor ? ' is-active' : ''}`}
              title="Pick custom color"
            >
              <input
                type="color"
                value={resolvedFrameColor}
                aria-label="Custom avatar border color"
                onChange={(e) => onColorSelect(e.target.value.toLowerCase())}
              />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function presetSwatchStyle(preset) {
  if (preset.colorMode === 0) {
    return { background: 'conic-gradient(from 0deg, #ff3b7c, #fbbf24, #4ade80, #22d3ee, #818cf8, #e879f9, #ff3b7c)' };
  }
  if (preset.colorMode === 1) {
    return { background: 'linear-gradient(135deg, #f8fafc 50%, #0b0d14 50%)' };
  }
  return { background: `linear-gradient(135deg, ${preset.borderColor || '#34e1ff'}, #0b111c 88%)` };
}

export function ThemePresetPicker({ presets, value, onSelect, ariaLabel = 'Theme preset' }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-theme-preset-grid" role="radiogroup" aria-label={ariaLabel}>
        {presets.map((preset) => {
          const isActive = value === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              className={`errl-theme-preset${isActive ? ' is-active' : ''}`}
              data-theme-preset={preset.id}
              role="radio"
              aria-checked={isActive}
              title={preset.label}
              onClick={() => onSelect(preset.id)}
            >
              <span className="errl-theme-preset__swatch" style={presetSwatchStyle(preset)} aria-hidden="true" />
              <span className="errl-theme-preset__name">{preset.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PaletteChips({ options, value, onSelect, ariaLabel = 'Palette', disabled = false }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-palette-row" role="radiogroup" aria-label={ariaLabel}>
        {options.map((option) => {
          const isActive = value === option.value;
          const stops = Array.isArray(option.stops) && option.stops.length
            ? option.stops
            : [option.color || '#34e1ff'];
          const background = stops.length > 1
            ? `linear-gradient(90deg, ${stops.join(', ')})`
            : stops[0];
          return (
            <button
              key={option.value}
              type="button"
              className={`errl-palette-chip${isActive ? ' is-active' : ''}`}
              data-palette={option.value}
              role="radio"
              aria-checked={isActive}
              disabled={disabled}
              onClick={() => onSelect(option.value)}
            >
              <span className="errl-palette-chip__swatch" style={{ background }} aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SegmentedPills({ options, value, onSelect, defaultValue, ariaLabel, disabled = false }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-segmented" role="radiogroup" aria-label={ariaLabel}>
        {options.map((option) => {
          const isDef = defaultValue !== undefined && option.value === defaultValue;
          return (
            <button
              key={option.value}
              type="button"
              className={`errl-segmented__pill${value === option.value ? ' is-active' : ''}`}
              role="radio"
              aria-checked={value === option.value}
              aria-label={option.title || option.label}
              title={isDef ? `${option.title || option.label} (Default)` : (option.title || undefined)}
              disabled={disabled}
              onClick={() => onSelect(option.value)}
            >
              <span>{option.label}</span>
              {isDef ? <DefaultDot /> : null}
            </button>
          );
        })}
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

export function BorderFxChips({ value, options, onSelect, defaultValue = 'off', ariaLabel = 'Border FX options' }) {
  return (
    <div className="errl-settings-compact">
      <div className="errl-border-chip-row" role="radiogroup" aria-label={ariaLabel}>
        {options.map((option) => {
          const isDef = defaultValue !== undefined && option.value === defaultValue;
          return (
            <button
              key={option.value}
              type="button"
              className={`errl-border-chip${value === option.value ? ' is-active' : ''}`}
              data-border={option.value}
              role="radio"
              aria-checked={value === option.value}
              title={isDef ? `${option.label} border (Default)` : `${option.label} border`}
              onClick={() => onSelect(option.value)}
            >
              <span className="errl-border-chip__preview" aria-hidden="true" />
              <span className="errl-border-chip__label">
                {option.label}
                {isDef ? <DefaultDot /> : null}
              </span>
            </button>
          );
        })}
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
   - StudioCheckbox: accessible toggle switch over a native checkbox
   - StudioStepSlider: native <input type="range"> with JS fill
     progress and optional clickable detent stops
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
        role="switch"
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

export function StudioToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  isDefault = false,
}) {
  return (
    <label
      htmlFor={id}
      className={`errl-studio-list-row${checked ? ' is-checked' : ''}${disabled ? ' is-disabled' : ''}`}
    >
      <span className="errl-studio-list-row__text">
        <span className="errl-studio-list-row__label">
          {label}
          {isDefault ? <DefaultDot /> : null}
        </span>
        {description ? <span className="errl-studio-list-row__desc">{description}</span> : null}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="errl-studio-check__input"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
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
  onChange,
  disabled = false,
  accentColor,
}) {
  const numMin = Number(min);
  const numMax = Number(max);
  const numVal = Number.isFinite(Number(value)) ? Number(value) : numMin;
  const clamped = Math.max(numMin, Math.min(numMax, numVal));
  const pct = numMax > numMin ? ((clamped - numMin) / (numMax - numMin)) * 100 : 0;
  const display = formatValue ? formatValue(clamped) : String(clamped);
  const { locked: scrollLocked, notifySliderActivity } = useSliderGroupLocked();

  const sliderStyle = {
    '--slider-progress': `${pct.toFixed(2)}%`,
    ...(accentColor ? { '--slider-fill-color': accentColor } : null),
  };

  return (
    <div
      className={`errl-studio-slider${disabled ? ' is-disabled' : ''}${scrollLocked ? ' is-scroll-locked' : ''}`}
      data-scroll-locked={scrollLocked ? '1' : undefined}
    >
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
        aria-valuetext={display}
        style={sliderStyle}
        onChange={(e) => {
          notifySliderActivity();
          onChange(Number(e.target.value));
        }}
      />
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
