'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUiPrefs } from './UiPrefsProvider';
import ForumStyleControls from './ForumStyleControls';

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
  onClose,
  user = null,
  onDirtyChange = null,
}) {
  const isSignedIn = Boolean(user?.id);
  const {
    uiColorMode,
    setUiColorMode,
    uiBorderColor,
    setUiBorderColor,
    uiInvertColors,
    setUiInvertColors,
  } = useUiPrefs();

  const [tab, setTab] = useState('basic');
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState(null);
  const panelRef = useRef(null);

  const colorMode = Number(uiColorMode ?? 0);
  const borderColor = typeof uiBorderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor)
    ? uiBorderColor
    : '#34e1ff';
  const invert = Boolean(uiInvertColors);

  useEffect(() => {
    if (isOpen) setCollapsed(false);
  }, [isOpen]);

  const applyBasic = async ({ nextMode = colorMode, nextBorder = borderColor, nextInvert = invert }) => {
    setUiColorMode(nextMode);
    setUiBorderColor(nextBorder);
    setUiInvertColors(nextInvert);
    if (!isSignedIn) {
      try {
        window.localStorage.setItem(
          'errl_guest_ui_prefs_v1',
          JSON.stringify({
            colorMode: nextMode,
            borderColor: nextBorder,
            invertColors: Boolean(nextInvert),
          }),
        );
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      await fetch('/api/auth/ui-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colorMode: nextMode,
          borderColor: nextBorder,
          invertColors: nextInvert,
        }),
      });
    } catch {
      // keep local preview active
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
      <div className="errl-style-popout__head" onPointerDown={handleDragStart}>
        <div className="errl-style-popout__title-wrap">
          <span className="errl-style-popout__dot" aria-hidden="true" />
          <span className="errl-style-popout__title">Style</span>
        </div>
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
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </div>

      {collapsed ? null : (
        <>
          <div className="errl-style-popout__tabs" role="tablist" aria-label="Style mode">
            <button
              type="button"
              role="tab"
              className={`errl-style-popout__tab${tab === 'basic' ? ' is-active' : ''}`}
              aria-selected={tab === 'basic' ? 'true' : 'false'}
              onClick={() => setTab('basic')}
            >
              Basic
            </button>
            <button
              type="button"
              role="tab"
              className={`errl-style-popout__tab${tab === 'advanced' ? ' is-active' : ''}`}
              aria-selected={tab === 'advanced' ? 'true' : 'false'}
              onClick={() => setTab('advanced')}
            >
              Advanced{isSignedIn ? '' : ' 🔒'}
            </button>
          </div>

          <div className="errl-style-popout__body">
            {tab === 'basic' ? (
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

                <div className="errl-style-popout__actions">
                  <button
                    type="button"
                    className="mobile-nav-style__lab-link mobile-nav-style__lab-link--ghost"
                    onClick={() => applyBasic({ nextMode: 0, nextBorder: '#34e1ff', nextInvert: false })}
                  >
                    Reset to Default
                  </button>
                  <a
                    href="https://errl.wtf/?dev=1"
                    className="mobile-nav-style__lab-link"
                  >
                    Explore Errl Phone ↗
                  </a>
                </div>
              </div>
            ) : !isSignedIn ? (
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
    </aside>
  );
}
