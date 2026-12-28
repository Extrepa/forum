'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

export const MOBILE_SLIDER_LOCK_KEY = 'errl_forum_mobile_slider_lock_v1';
const LOCK_PREF_EVENT = 'errl:forum-slider-lock-pref';
const GROUP_UNLOCK_EVENT = 'errl:forum-slider-group-unlock';
const MOBILE_QUERY = '(max-width: 640px), (pointer: coarse)';
const TAP_MAX_MOVE = 8;
const TAP_MAX_MS = 350;
const INTERACTIVE_EXCLUDE = 'button, a, select, input[type="checkbox"], input[type="radio"], input[type="text"], input[type="color"], input[type="file"], summary, label.errl-studio-list-row, label.errl-studio-check, .errl-studio-field';

const SliderGroupContext = createContext({
  locked: false,
  notifySliderActivity: () => {},
});

export function useSliderGroupLocked() {
  return useContext(SliderGroupContext);
}

function readLockPref() {
  try {
    return window.localStorage.getItem(MOBILE_SLIDER_LOCK_KEY) !== '0';
  } catch {
    return true;
  }
}

function findScrollParent(el) {
  let node = el ? el.parentElement : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const cs = window.getComputedStyle(node);
    const oy = cs.overflowY;
    if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight + 2) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Shared SSR-safe preference hook for small-screen/touch scroll-safe slider locks.
 * Starts inactive on server/hydration, activates inside useEffect when viewport matches
 * `(max-width: 640px), (pointer: coarse)` and user has not disabled the preference.
 */
export function useMobileSliderLockPref() {
  const [enabled, setEnabledState] = useState(true);
  const [isSmallOrTouch, setIsSmallOrTouch] = useState(false);

  useEffect(() => {
    setEnabledState(readLockPref());
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia(MOBILE_QUERY) : null;
    const syncMq = () => setIsSmallOrTouch(mq ? mq.matches : window.innerWidth <= 640);
    syncMq();

    const onPrefChange = (e) => {
      if (e && e.detail && typeof e.detail.enabled === 'boolean') {
        setEnabledState(e.detail.enabled);
      } else {
        setEnabledState(readLockPref());
      }
    };
    const onStorage = (e) => {
      if (e.key === MOBILE_SLIDER_LOCK_KEY) setEnabledState(readLockPref());
    };

    if (mq) {
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', syncMq);
      else if (typeof mq.addListener === 'function') mq.addListener(syncMq);
    }
    window.addEventListener('resize', syncMq, { passive: true });
    window.addEventListener(LOCK_PREF_EVENT, onPrefChange);
    window.addEventListener('storage', onStorage);

    return () => {
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', syncMq);
        else if (typeof mq.removeListener === 'function') mq.removeListener(syncMq);
      }
      window.removeEventListener('resize', syncMq);
      window.removeEventListener(LOCK_PREF_EVENT, onPrefChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setEnabled = useCallback((next) => {
    const boolVal = Boolean(next);
    setEnabledState(boolVal);
    try {
      window.localStorage.setItem(MOBILE_SLIDER_LOCK_KEY, boolVal ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    try {
      window.dispatchEvent(new CustomEvent(LOCK_PREF_EVENT, { detail: { enabled: boolVal } }));
    } catch {
      // ignore
    }
  }, []);

  return {
    enabled,
    setEnabled,
    isActive: Boolean(enabled && isSmallOrTouch),
  };
}

/**
 * Wraps a group of range sliders with a small-screen/touch scroll-safe lock.
 * Renders children unwrapped on desktop or when user disabled the preference.
 */
export function MobileSliderLockGroup({
  children,
  label = 'Sliders',
  compact = false,
  lockControls = false,
  className = '',
}) {
  const { isActive } = useMobileSliderLockPref();
  const groupId = useId();
  const groupRef = useRef(null);
  const [unlocked, setUnlocked] = useState(false);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const unlockScrollYRef = useRef(0);
  const scrollParentRef = useRef(null);
  const pointerRef = useRef(null);
  const pulseTimerRef = useRef(0);

  const lock = useCallback(() => {
    setUnlocked(false);
    setJustUnlocked(false);
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = 0;
    }
  }, []);

  const getScrollPos = useCallback(() => {
    const sp = scrollParentRef.current;
    return sp ? sp.scrollTop : window.scrollY;
  }, []);

  const unlock = useCallback((pulse = true) => {
    const el = groupRef.current;
    scrollParentRef.current = findScrollParent(el);
    unlockScrollYRef.current = scrollParentRef.current ? scrollParentRef.current.scrollTop : window.scrollY;
    setUnlocked(true);
    try {
      window.dispatchEvent(new CustomEvent(GROUP_UNLOCK_EVENT, { detail: { groupId } }));
    } catch {
      // ignore
    }
    if (pulse) {
      setJustUnlocked(true);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => {
        setJustUnlocked(false);
        pulseTimerRef.current = 0;
      }, 450);
    }
  }, [groupId]);

  const notifySliderActivity = useCallback(() => {
    if (!unlocked) return;
    unlockScrollYRef.current = getScrollPos();
  }, [unlocked, getScrollPos]);

  // Reset unlock when lock mode deactivates
  useEffect(() => {
    if (!isActive && unlocked) lock();
  }, [isActive, unlocked, lock]);

  // Cleanup timer on unmount
  useEffect(() => () => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
  }, []);

  // Single unlocked group: lock when another group unlocks
  useEffect(() => {
    if (!unlocked) return undefined;
    const onOtherUnlock = (e) => {
      if (e && e.detail && e.detail.groupId && e.detail.groupId !== groupId) {
        lock();
      }
    };
    window.addEventListener(GROUP_UNLOCK_EVENT, onOtherUnlock);
    return () => window.removeEventListener(GROUP_UNLOCK_EVENT, onOtherUnlock);
  }, [unlocked, groupId, lock]);

  // Auto-relock when enclosing <details> closes
  useEffect(() => {
    if (!unlocked || !groupRef.current) return undefined;
    const detailsEl = groupRef.current.closest('details');
    if (!detailsEl) return undefined;
    const onToggle = () => {
      if (!detailsEl.open) lock();
    };
    detailsEl.addEventListener('toggle', onToggle);
    return () => detailsEl.removeEventListener('toggle', onToggle);
  }, [unlocked, lock]);

  // Auto-relock when user scrolls away from the unlocked group
  useEffect(() => {
    if (!unlocked || !groupRef.current) return undefined;
    const sp = findScrollParent(groupRef.current);
    scrollParentRef.current = sp;

    const handleScroll = () => {
      const el = groupRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vpTop = sp ? sp.getBoundingClientRect().top : 0;
      const vpBottom = sp ? sp.getBoundingClientRect().bottom : window.innerHeight;
      const vpHeight = Math.max(1, vpBottom - vpTop);
      const overlap = Math.min(vpBottom, rect.bottom) - Math.max(vpTop, rect.top);
      const curScroll = sp ? sp.scrollTop : window.scrollY;
      const delta = Math.abs(curScroll - unlockScrollYRef.current);
      const maxDelta = Math.max(180, rect.height * 0.8);

      if (
        overlap <= 0 ||
        (overlap < rect.height * 0.45 && overlap < vpHeight * 0.35) ||
        delta > maxDelta
      ) {
        lock();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    if (sp) sp.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (sp) sp.removeEventListener('scroll', handleScroll);
    };
  }, [unlocked, lock]);

  const handlePointerDown = useCallback((e) => {
    if (!isActive || unlocked) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    if (lockControls) {
      if (target.closest('.errl-slider-guard__btn')) return;
      pointerRef.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        at: performance.now(),
        moved: false,
      };
      return;
    }
    if (target.closest(INTERACTIVE_EXCLUDE)) return;
    const sliderRow = target.closest('.errl-studio-slider, .errl-boombox__wave-row, .errl-avatar-slider-row') ||
      (target.querySelector && target.querySelector('input[type="range"]') ? target : null);
    if (!sliderRow) return;
    pointerRef.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      at: performance.now(),
      moved: false,
    };
  }, [isActive, unlocked, lockControls]);

  const handlePointerMove = useCallback((e) => {
    const st = pointerRef.current;
    if (!st || e.pointerId !== st.id) return;
    if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > TAP_MAX_MOVE) {
      st.moved = true;
    }
  }, []);

  const handlePointerUp = useCallback((e) => {
    const st = pointerRef.current;
    if (!st || e.pointerId !== st.id) return;
    pointerRef.current = null;
    if (!isActive || unlocked || st.moved) return;
    if (performance.now() - st.at >= TAP_MAX_MS) return;
    unlock(true);
  }, [isActive, unlocked, unlock]);

  const handlePointerCancel = useCallback(() => {
    pointerRef.current = null;
  }, []);

  if (!isActive) {
    return <>{children}</>;
  }

  const locked = !unlocked;
  const classes = [
    'errl-slider-guard',
    locked ? 'is-locked' : 'is-unlocked',
    lockControls ? 'is-controls-locked' : '',
    compact ? 'is-compact' : '',
    justUnlocked ? 'is-just-unlocked' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <SliderGroupContext.Provider value={{ locked, notifySliderActivity }}>
      <div
        ref={groupRef}
        className={classes}
        data-slider-guard={locked ? 'locked' : 'unlocked'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <div className="errl-slider-guard__bar">
          <span className="errl-slider-guard__hint">
            {locked ? `🔒 ${label} locked` : `🔓 Editing ${label}`}
          </span>
          <button
            type="button"
            className={`errl-slider-guard__btn${unlocked ? ' is-unlocked' : ''}`}
            aria-pressed={unlocked}
            onClick={(e) => {
              e.stopPropagation();
              if (unlocked) lock();
              else unlock(true);
            }}
          >
            {unlocked ? 'Done' : 'Edit'}
          </button>
        </div>
        {children}
      </div>
    </SliderGroupContext.Provider>
  );
}
