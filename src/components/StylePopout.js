'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUiPrefs } from './UiPrefsProvider';
import ForumStyleControls from './ForumStyleControls';
import ErrlTabSwitcher from './ErrlTabSwitcher';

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
  } = useUiPrefs();

  const [tab, setTab] = useState(initialTab);
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimerRef = useRef(null);
  const panelRef = useRef(null);

  const colorMode = Number(uiColorMode ?? 0);
  const borderColor = typeof uiBorderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor)
    ? uiBorderColor
    : '#34e1ff';
  const invert = Boolean(uiInvertColors);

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
  }, []);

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
              applyBasic({ nextMode: 0, nextBorder: '#34e1ff', nextInvert: false });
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
