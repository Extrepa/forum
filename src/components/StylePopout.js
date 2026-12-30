'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUiPrefs } from './UiPrefsProvider';
import ForumStyleControls from './ForumStyleControls';
import ErrlTabSwitcher from './ErrlTabSwitcher';
import ErrlSelect from './ErrlSelect';
import {
  FORUM_BORDER_FX_KEY,
  readBorderFxOpts,
  readHeaderSnakeEnabled,
} from './ForumBorderFxHost';
import { readBackdropFxPrefs } from '../lib/backdropFxPrefs';
import {
  STUDIO_PRESETS_EVENT,
  deleteStudioPreset,
  readStudioPresets,
  saveStudioPreset,
} from '../lib/studioPresets';
import {
  STYLE_PREVIEW_EVENT,
  clearStylePreview,
  getStylePreview,
  setStylePreview,
} from '../lib/stylePreviewBus';

const BASIC_PREVIEW_KEYS = ['uiColorMode', 'uiBorderColor', 'uiInvertColors'];
const GUEST_UI_PREFS_KEY = 'errl_guest_ui_prefs_v1';

export const OPEN_STYLE_POPOUT_EVENT = 'errl:open-style-popout';

const QUICK_THEME_PRESETS = [
  { id: 'rainbow', label: 'Errl Rainbow', colorMode: 0, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#34e1ff,#ff34f5,#f5ffb7,#00f5a0)' },
  { id: 'mono', label: 'Calm Mono', colorMode: 1, borderColor: '#e5eef7', invertColors: false, bar: 'linear-gradient(90deg,#e5eef7,#9aa5b4,#e5eef7)' },
  { id: 'cyber-cyan', label: 'Cyber Cyan', colorMode: 2, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#00d9ff,#34e1ff,#9bf3ff)' },
  { id: 'ultraviolet', label: 'Ultraviolet', colorMode: 2, borderColor: '#b76cff', invertColors: false, bar: 'linear-gradient(90deg,#7c3aed,#b76cff,#e879f9)' },
  { id: 'acid-lime', label: 'Acid Lime', colorMode: 2, borderColor: '#00f5a0', invertColors: false, bar: 'linear-gradient(90deg,#00f5a0,#a3e635,#34e1ff)' },
  { id: 'sunset-ember', label: 'Sunset Ember', colorMode: 2, borderColor: '#ff7a3d', invertColors: false, bar: 'linear-gradient(90deg,#ff4d4d,#ff7a3d,#fbbf24)' },
  { id: 'inverted-light', label: 'Inverted Light', colorMode: 0, borderColor: '#34e1ff', invertColors: true, bar: 'linear-gradient(90deg,#e2e8f0,#34e1ff,#ff34f5)' },
];

export default function StylePopout({
  isOpen,
  initialTab = 'basic',
  onClose,
  user = null,
  onDirtyChange = null,
  inlineOnly = false,
  onPopOut = null,
  onMinimize = null,
}) {
  const isSignedIn = Boolean(user?.id);
  const {
    uiColorMode,
    setUiColorMode,
    uiBorderColor,
    setUiBorderColor,
    uiInvertColors,
    setUiInvertColors,
    avatarFrameMode,
  } = useUiPrefs();

  const [tab, setTab] = useState(initialTab);
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [previewSnap, setPreviewSnap] = useState(() => (typeof window !== 'undefined' ? getStylePreview() : null));
  const [savingBasic, setSavingBasic] = useState(false);
  const [savedFlashMode, setSavedFlashMode] = useState(null); // null | 'account' | 'guest'
  const [savedPresets, setSavedPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [presetSaveOpen, setPresetSaveOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [presetNotice, setPresetNotice] = useState('');
  const resetTimerRef = useRef(null);
  const savedTimerRef = useRef(null);
  const presetNoticeTimerRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const syncPresets = () => {
      const next = readStudioPresets();
      setSavedPresets(next);
      setSelectedPresetId((prev) => (prev && next.some((p) => p.id === prev) ? prev : ''));
    };
    syncPresets();
    window.addEventListener(STUDIO_PRESETS_EVENT, syncPresets);
    return () => window.removeEventListener(STUDIO_PRESETS_EVENT, syncPresets);
  }, []);

  useEffect(() => {
    const syncPreview = () => {
      const cur = getStylePreview();
      setPreviewSnap(cur ? { ...cur } : null);
    };
    syncPreview();
    window.addEventListener(STYLE_PREVIEW_EVENT, syncPreview);
    return () => window.removeEventListener(STYLE_PREVIEW_EVENT, syncPreview);
  }, []);

  const savedMode = Number(uiColorMode ?? 0);
  const savedBorderColor = typeof uiBorderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor)
    ? uiBorderColor
    : '#34e1ff';
  const savedInvert = Boolean(uiInvertColors);

  const colorMode = previewSnap?.uiColorMode !== undefined ? Number(previewSnap.uiColorMode) : savedMode;
  const borderColor =
    typeof previewSnap?.uiBorderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(previewSnap.uiBorderColor)
      ? previewSnap.uiBorderColor
      : savedBorderColor;
  const invert = previewSnap?.uiInvertColors !== undefined ? Boolean(previewSnap.uiInvertColors) : savedInvert;
  const isBasicDirty =
    colorMode !== savedMode ||
    borderColor.toLowerCase() !== savedBorderColor.toLowerCase() ||
    invert !== savedInvert;

  const disarmReset = () => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setResetArmed(false);
  };

  useEffect(() => {
    if (isOpen) {
      setCollapsed(false);
      setTab(initialTab === 'advanced' ? 'advanced' : 'basic');
    }
    disarmReset();
  }, [isOpen, initialTab]);

  useEffect(() => () => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    if (presetNoticeTimerRef.current) clearTimeout(presetNoticeTimerRef.current);
  }, []);

  const flashPresetNotice = (msg) => {
    setPresetNotice(msg);
    if (presetNoticeTimerRef.current) clearTimeout(presetNoticeTimerRef.current);
    presetNoticeTimerRef.current = setTimeout(() => {
      presetNoticeTimerRef.current = null;
      setPresetNotice('');
    }, 2600);
  };

  const applyBasic = ({ nextMode = colorMode, nextBorder = borderColor, nextInvert = invert }) => {
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
    setSavedFlashMode(null);
    const matchesSaved =
      Number(nextMode) === savedMode &&
      String(nextBorder || '#34e1ff').toLowerCase() === savedBorderColor.toLowerCase() &&
      Boolean(nextInvert) === savedInvert;
    if (matchesSaved) {
      clearStylePreview(BASIC_PREVIEW_KEYS);
      return;
    }
    setStylePreview({
      uiColorMode: nextMode,
      uiBorderColor: nextBorder,
      uiInvertColors: Boolean(nextInvert),
    });
  };

  const handleDiscardBasic = () => {
    clearStylePreview(BASIC_PREVIEW_KEYS);
  };

  const handleSaveBasic = async () => {
    if (savingBasic || !isBasicDirty) return;
    if (!isSignedIn) {
      try {
        window.localStorage.setItem(
          GUEST_UI_PREFS_KEY,
          JSON.stringify({ colorMode, borderColor, invertColors: invert })
        );
      } catch {
        // ignore storage errors
      }
      setUiColorMode(colorMode);
      setUiBorderColor(borderColor);
      setUiInvertColors(invert);
      clearStylePreview(BASIC_PREVIEW_KEYS);
      setSavedFlashMode('guest');
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        savedTimerRef.current = null;
        setSavedFlashMode(null);
      }, 8000);
      return;
    }
    setSavingBasic(true);
    try {
      const res = await fetch('/api/auth/ui-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colorMode,
          borderColor,
          invertColors: invert,
        }),
      });
      if (res.ok) {
        setUiColorMode(colorMode);
        setUiBorderColor(borderColor);
        setUiInvertColors(invert);
        clearStylePreview(BASIC_PREVIEW_KEYS);
        setSavedFlashMode('account');
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => {
          savedTimerRef.current = null;
          setSavedFlashMode(null);
        }, 2500);
      }
    } catch {
      // keep preview active if network save fails
    } finally {
      setSavingBasic(false);
    }
  };

  const handleApplyPreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return;
    const found = savedPresets.find((p) => p.id === presetId);
    if (!found?.snapshot) return;
    const snap = found.snapshot;
    applyBasic({
      nextMode: Number(snap.colorMode ?? 0),
      nextBorder:
        typeof snap.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(snap.borderColor)
          ? snap.borderColor
          : '#34e1ff',
      nextInvert: Boolean(snap.invertColors),
    });
    flashPresetNotice(`Applied "${found.name}".`);
  };

  const handleSavePresetSubmit = (ev) => {
    ev.preventDefault();
    let borderFxMode = 'off';
    let portalFxEnabled = true;
    try {
      borderFxMode = window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'off';
      portalFxEnabled = window.localStorage.getItem('errl_forum_portal_fx') !== '0';
    } catch {
      // ignore storage errors
    }
    const res = saveStudioPreset(presetNameInput, {
      colorMode,
      borderColor,
      invertColors: invert,
      avatarFrameMode,
      borderFxMode,
      borderFxOpts: readBorderFxOpts(),
      headerSnakeEnabled: readHeaderSnakeEnabled(),
      portalFxEnabled,
      backdropFx: readBackdropFxPrefs(),
    });
    if (!res.ok) {
      flashPresetNotice(res.error || 'Enter a preset name.');
      return;
    }
    setSavedPresets(res.presets);
    setSelectedPresetId(res.preset.id);
    setPresetNameInput('');
    setPresetSaveOpen(false);
    flashPresetNotice(`Saved preset "${res.preset.name}".`);
  };

  const handleDeletePreset = () => {
    if (!selectedPresetId) return;
    const found = savedPresets.find((p) => p.id === selectedPresetId);
    const next = deleteStudioPreset(selectedPresetId);
    setSavedPresets(next);
    setSelectedPresetId('');
    flashPresetNotice(found ? `Deleted "${found.name}".` : 'Preset deleted.');
  };

  const handleResetBasic = async () => {
    clearStylePreview(BASIC_PREVIEW_KEYS);
    setSelectedPresetId('');
    const defaults = { colorMode: 0, borderColor: '#34e1ff', invertColors: false };
    setUiColorMode(defaults.colorMode);
    setUiBorderColor(defaults.borderColor);
    setUiInvertColors(defaults.invertColors);
    if (!isSignedIn) {
      try {
        window.localStorage.removeItem(GUEST_UI_PREFS_KEY);
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      await fetch('/api/auth/ui-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(defaults),
      });
      setSavedFlashMode('account');
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        savedTimerRef.current = null;
        setSavedFlashMode(null);
      }, 2500);
    } catch {
      // ignore network error
    }
  };

  const handleDragStart = (ev) => {
    if (typeof window === 'undefined' || window.innerWidth <= 640) return;
    if (ev.target.closest?.('button')) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const ox = ev.clientX - rect.left;
    const oy = ev.clientY - rect.top;
    const onMove = (m) => {
      const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, m.clientX - ox));
      const y = Math.max(8, Math.min(window.innerHeight - 60, m.clientY - oy));
      setPos({ x, y });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (!isOpen) return null;

  const basicContent = (
    <div className="errl-style-popout__section">
      <div className="errl-browse-style__sublabel">Color mode</div>
      <div className="errl-browse-mode-grid" role="group" aria-label="Site color mode">
        <button
          type="button"
          className={`errl-browse-mode-card errl-browse-mode-card--rainbow${colorMode === 0 ? ' is-active' : ''}`}
          aria-pressed={colorMode === 0 ? 'true' : 'false'}
          onClick={() => applyBasic({ nextMode: 0 })}
        >
          <span className="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--rainbow" aria-hidden="true" />
          <span>Rainbow</span>
        </button>
        <button
          type="button"
          className={`errl-browse-mode-card errl-browse-mode-card--mono${colorMode === 1 ? ' is-active' : ''}`}
          aria-pressed={colorMode === 1 ? 'true' : 'false'}
          onClick={() => applyBasic({ nextMode: 1 })}
        >
          <span className="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--mono" aria-hidden="true" />
          <span>Mono</span>
        </button>
        <button
          type="button"
          className={`errl-browse-mode-card errl-browse-mode-card--neon${colorMode === 2 ? ' is-active' : ''}`}
          aria-pressed={colorMode === 2 ? 'true' : 'false'}
          onClick={() => applyBasic({ nextMode: 2 })}
        >
          <span
            className="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--neon"
            style={{ '--neon-swatch': borderColor }}
            aria-hidden="true"
          />
          <span>Neon</span>
        </button>
      </div>

      {colorMode === 2 ? (
        <div className="errl-browse-neon-row">
          <span className="errl-browse-neon-row__label">Neon accent</span>
          <input
            type="color"
            className="errl-vibe-color"
            value={borderColor}
            aria-label="Custom neon accent color"
            onChange={(e) => applyBasic({ nextMode: 2, nextBorder: e.target.value })}
          />
          <span className="errl-browse-neon-row__hex">{borderColor.toUpperCase()}</span>
        </div>
      ) : null}

      <div className="errl-browse-style__sublabel">Quick themes</div>
      <div className="errl-theme-preset-grid" role="group" aria-label="Quick themes">
        {QUICK_THEME_PRESETS.map((p) => {
          const active =
            colorMode === p.colorMode &&
            invert === p.invertColors &&
            (p.colorMode !== 2 || borderColor.toLowerCase() === p.borderColor.toLowerCase());
          return (
            <button
              key={p.id}
              type="button"
              className={`errl-theme-preset-chip${active ? ' is-active' : ''}`}
              aria-pressed={active ? 'true' : 'false'}
              style={{ '--preset-bar': p.bar, '--preset-accent': p.borderColor }}
              onClick={() => applyBasic({ nextMode: p.colorMode, nextBorder: p.borderColor, nextInvert: p.invertColors })}
            >
              <span className="errl-theme-preset-chip__bar" aria-hidden="true" />
              <span className="errl-theme-preset-chip__label">{p.label}</span>
            </button>
          );
        })}
      </div>

      <label className="errl-style-popout__toggle">
        <span>Invert colors (Light)</span>
        <input
          type="checkbox"
          role="switch"
          className="errl-studio-check__input"
          checked={invert}
          onChange={(e) => applyBasic({ nextInvert: e.target.checked })}
        />
      </label>

      {savedFlashMode === 'account' && !isBasicDirty ? (
        <div className="errl-basic-save-bar errl-basic-save-bar--saved" role="status">
          <span className="errl-basic-save-bar__msg">Saved to your account ✓</span>
        </div>
      ) : savedFlashMode === 'guest' && !isBasicDirty ? (
        <div className="errl-basic-save-bar errl-basic-save-bar--saved errl-basic-save-bar--guest-upsell" role="status">
          <div className="errl-basic-save-bar__copy">
            <span className="errl-basic-save-bar__msg">Saved locally ✓</span>
            <span className="errl-basic-save-bar__sub">Sign in or make an account to save multiple presets &amp; sync across devices.</span>
          </div>
          <Link href="/?auth=signin" className="errl-basic-save-btn" onClick={onClose}>
            Sign in
          </Link>
        </div>
      ) : isBasicDirty ? (
        <div className="errl-basic-save-bar" role="status">
          <span className="errl-basic-save-bar__msg">Unsaved preview</span>
          <div className="errl-basic-save-bar__btns">
            <button
              type="button"
              className="errl-basic-discard-btn"
              disabled={savingBasic}
              onClick={handleDiscardBasic}
            >
              Discard
            </button>
            <button
              type="button"
              className="errl-basic-save-btn"
              disabled={savingBasic}
              onClick={handleSaveBasic}
            >
              {savingBasic ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : null}

      {isSignedIn ? (
        <div className="errl-style-presets">
          <div className="errl-browse-style__sublabel">My presets</div>
          <div className="errl-style-presets__bar">
            <ErrlSelect
              ariaLabel="Saved presets"
              value={selectedPresetId}
              placeholder={savedPresets.length > 0 ? 'Saved presets…' : 'No saved presets yet'}
              options={[
                { value: '', label: savedPresets.length > 0 ? 'Saved presets…' : 'No saved presets yet' },
                ...savedPresets.map((preset) => ({ value: preset.id, label: preset.name })),
              ]}
              onChange={(val) => handleApplyPreset(val)}
            />
            <button
              type="button"
              className="errl-style-presets__btn"
              onClick={() => {
                setPresetSaveOpen((v) => !v);
                setPresetNameInput('');
              }}
            >
              + Preset
            </button>
            {selectedPresetId ? (
              <button
                type="button"
                className="errl-style-presets__btn errl-style-presets__btn--danger"
                onClick={handleDeletePreset}
                title="Delete selected preset"
              >
                Delete
              </button>
            ) : null}
          </div>
          {presetSaveOpen ? (
            <form className="errl-style-presets__form" onSubmit={handleSavePresetSubmit}>
              <input
                type="text"
                className="errl-style-presets__input"
                maxLength={32}
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Name this preset…"
                aria-label="Preset name"
                autoFocus
              />
              <button type="submit" className="errl-basic-save-btn">
                Save
              </button>
              <button
                type="button"
                className="errl-basic-discard-btn"
                onClick={() => setPresetSaveOpen(false)}
              >
                Cancel
              </button>
            </form>
          ) : null}
          {presetNotice ? (
            <div className="errl-style-presets__notice" role="status">{presetNotice}</div>
          ) : null}
        </div>
      ) : savedFlashMode !== 'guest' || isBasicDirty ? (
        <div className="errl-style-presets-upsell">
          <div className="errl-style-presets-upsell__row">
            <span className="errl-style-presets-upsell__title">Want multiple saved presets?</span>
            <Link href="/?auth=signin" className="errl-style-presets-upsell__link" onClick={onClose}>
              Sign in
            </Link>
          </div>
          <p className="errl-style-presets-upsell__note">
            Save your look locally now, or create an account to save &amp; switch multiple presets.
          </p>
        </div>
      ) : null}

      <div className="errl-style-popout__actions errl-style-popout__actions--basic">
        <a
          href="https://errl.wtf/?dev=1"
          className="mobile-nav-style__lab-link"
        >
          Explore Errl Phone ↗
        </a>
        <button
          type="button"
          className={`mobile-nav-style__lab-link mobile-nav-style__lab-link--ghost errl-style-reset-btn${resetArmed ? ' is-confirming' : ''}`}
          aria-label={resetArmed ? 'Click again to confirm reset to defaults' : 'Reset style to defaults'}
          onBlur={disarmReset}
          onClick={() => {
            if (resetArmed) {
              disarmReset();
              handleResetBasic();
              return;
            }
            setResetArmed(true);
            if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
            resetTimerRef.current = setTimeout(() => {
              resetTimerRef.current = null;
              setResetArmed(false);
            }, 4000);
          }}
        >
          {resetArmed ? 'Confirm?' : 'Reset'}
        </button>
      </div>
    </div>
  );

  if (inlineOnly) {
    return (
      <div id="mobile-nav-inline-style" className="errl-browse-inline-style" aria-label="Quick basic style controls">
        <div className="errl-inline-style__head">
          <div className="errl-style-popout__title-wrap">
            <span className="errl-style-popout__dot" aria-hidden="true" />
            <span className="errl-style-popout__title">Style</span>
          </div>
          <div className="errl-style-popout__head-actions">
            <button
              type="button"
              className="errl-style-popout__icon-btn errl-style-popout__icon-btn--popout"
              aria-label="Pop out Style panel"
              title="Pop out"
              onClick={() => {
                if (typeof onPopOut === 'function') onPopOut('basic');
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 3h6v6" />
                <path d="M10 14 21 3" />
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              </svg>
            </button>
            <button
              type="button"
              className="errl-style-popout__icon-btn"
              aria-label="Minimize Style"
              title="Minimize"
              onClick={() => {
                if (typeof onMinimize === 'function') onMinimize();
              }}
            >
              ▾
            </button>
          </div>
        </div>
        <ErrlTabSwitcher
          className="errl-popout-tab-switcher"
          tabs={[
            { id: 'basic', label: 'Basic' },
            { id: 'advanced', label: isSignedIn ? 'Advanced' : 'Advanced 🔒' },
          ]}
          activeTab="basic"
          onTabChange={(nextTab) => {
            if (nextTab === 'advanced' && typeof onPopOut === 'function') {
              onPopOut('advanced');
            }
          }}
          colorSequence={['#34E1FF', '#FF34F5']}
        />
        {basicContent}
      </div>
    );
  }

  const floatingStyle = pos && typeof window !== 'undefined' && window.innerWidth > 640
    ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' }
    : undefined;

  return (
    <aside
      ref={panelRef}
      id="forum-style-popout"
      className={`errl-style-popout${collapsed ? ' is-collapsed' : ''}`}
      style={floatingStyle}
      aria-label="Site style controls"
    >
      <div className="errl-style-popout__surface">
        <div className="errl-style-popout__head" onPointerDown={handleDragStart}>
          <div className="errl-style-popout__title-wrap">
            <span className="errl-style-popout__dot" aria-hidden="true" />
            <span className="errl-style-popout__title">Style</span>
          </div>
          <span className="errl-style-popout__vibe-bar" aria-hidden="true" />
          <div className="errl-style-popout__head-actions">
            <button
              type="button"
              className="errl-style-popout__icon-btn"
              aria-label={collapsed ? 'Expand Style' : 'Minimize Style'}
              title={collapsed ? 'Expand' : 'Minimize'}
              onClick={() => setCollapsed((p) => !p)}
            >
              {collapsed ? '▴' : '▾'}
            </button>
            <button
              type="button"
              className="errl-style-popout__icon-btn"
              aria-label="Close Style panel"
              title="Close"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new Event('errl:close-browse-drawer-preview'));
                }
                if (typeof onClose === 'function') onClose();
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {collapsed ? null : (
          <>
            <div className="errl-style-popout__tabs">
              <ErrlTabSwitcher
                className="errl-popout-tab-switcher"
                tabs={[
                  { id: 'basic', label: 'Basic' },
                  { id: 'advanced', label: isSignedIn ? 'Advanced' : 'Advanced 🔒' },
                ]}
                activeTab={tab}
                onTabChange={setTab}
                colorSequence={['#34E1FF', '#FF34F5']}
              />
            </div>

            <div className="errl-style-popout__body">
              {tab === 'basic' ? basicContent : !isSignedIn ? (
                <div className="errl-style-lock-card">
                  <div className="errl-style-lock-card__icon" aria-hidden="true">🔒</div>
                  <h3>Sign in for Advanced FX</h3>
                  <p>
                    Sign in with your Errl account to unlock <strong>Border FX</strong>,{' '}
                    <strong>Bubble Snake Orbit</strong>, custom <strong>Backdrop Bubbles</strong>,
                    and saved presets.
                  </p>
                  <div className="errl-style-lock-card__actions">
                    <Link href="/?auth=signin" className="mobile-nav-style__lab-link" onClick={onClose}>
                      Sign in / Join
                    </Link>
                    <a
                      href="https://errl.wtf/?dev=1"
                      className="mobile-nav-style__lab-link mobile-nav-style__lab-link--ghost"
                    >
                      Explore Errl Phone
                    </a>
                  </div>
                </div>
              ) : (
                <div className="errl-style-popout__section errl-settings-compact errl-settings-compact--drawer">
                  <ForumStyleControls
                    user={user}
                    mode="quick"
                    hideBasicControls={true}
                    onDirtyChange={onDirtyChange}
                  />
                  <div className="errl-style-popout__actions">
                    <Link
                      href="/account?tab=ui"
                      prefetch={false}
                      className="mobile-nav-style__lab-link"
                      onClick={onClose}
                    >
                      Full Themes &amp; UI ↗
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
