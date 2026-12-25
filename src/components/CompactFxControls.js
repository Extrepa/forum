'use client';

// Presentational controls for the Account "Site & UI" / "Visual Intensity"
// cards and the Browse (mobile-nav drawer) Style section. These components
// only render and call the onSelect/onToggle handlers their parents already
// own — no state, storage keys, API payloads, or FX engines live here.
// Values are the existing ones: color modes 0/1/2, FX tier ids from
// FX_INTENSITY_TIERS, avatar modes ring/glow/minimal, border FX mode strings.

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

export function AvatarFramePicker({ value, onSelect, ariaLabel = 'Avatar border style' }) {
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
              <span className="errl-avatar-face">
                <i />
                <i />
              </span>
            </span>
            <span className="errl-avatar-opt__text">
              <strong>{option.label}</strong>
              <span>{option.sublabel}</span>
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
