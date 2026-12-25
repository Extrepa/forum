'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import HeaderSetupBanner from './HeaderSetupBanner';
import ForumLogo from './ForumLogo';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import NotificationsMenu from './NotificationsMenu';
import GlobalNewPostButton from './GlobalNewPostButton';
import Username from './Username';
import { useUiPrefs } from './UiPrefsProvider';
import { getForumStrings } from '../lib/forum-texts';
import { subscribeMediaQuery } from '../lib/mediaQueryListener';
import { getStableUsernameColorIndex } from '../lib/usernameColor';
import { getMoodAccentColor } from '../lib/moodThemes';
import {
  FX_INTENSITY_TIERS,
  applyIntensityTier,
  detectCurrentIntensityTier,
} from '../lib/fxIntensityPresets';
import { BORDER_FX_EVENT } from './ForumBorderFxHost';
import {
  FxTierPicker,
  ThemeSwatches,
  ToggleChip,
} from './CompactFxControls';

const USERNAME_HEX_PALETTE = [
  '#34E1FF',
  '#FF34F5',
  '#FFFF00',
  '#00FF41',
  '#FF6B00',
  '#B026FF',
  '#00D9FF',
  '#CCFF00',
];

const ROLE_META = {
  admin: { label: 'Admin', color: '#FF34F5' },
  mod: { label: 'Mod', color: '#34E1FF' },
  drip_nomad: { label: 'Drip Nomad', color: '#00F5A0' },
  user: { label: 'Member', color: '#F5FFB7' },
};

function isActivePath(pathname, href) {
  if (!pathname) return false;
  if (href === '/') return pathname === '/';
  return pathname.startsWith(href);
}

export default function SiteHeader({ subtitle, isAdmin, isSignedIn, user, needsAccountSetup = false }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    loreEnabled,
    uiColorMode,
    setUiColorMode,
    uiBorderColor,
    setUiBorderColor,
    uiInvertColors,
    setUiInvertColors,
  } = useUiPrefs();
  const strings = getForumStrings({ useLore: loreEnabled });
  const navDisabled = !isSignedIn;

  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);

  const handleDrawerColorMode = useCallback(async (nextMode, nextBorderColor = uiBorderColor || '#34e1ff') => {
    setUiColorMode(nextMode);
    if (nextBorderColor) setUiBorderColor(nextBorderColor);
    try {
      await fetch('/api/auth/ui-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colorMode: nextMode,
          borderColor: nextBorderColor,
          invertColors: Boolean(uiInvertColors),
          loreEnabled: Boolean(loreEnabled),
        }),
      });
    } catch (_) {}
  }, [loreEnabled, setUiBorderColor, setUiColorMode, uiBorderColor, uiInvertColors]);

  const handleDrawerInvert = useCallback(async (nextInvert) => {
    setUiInvertColors(nextInvert);
    try {
      await fetch('/api/auth/ui-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colorMode: uiColorMode,
          borderColor: uiBorderColor || '#34e1ff',
          invertColors: Boolean(nextInvert),
          loreEnabled: Boolean(loreEnabled),
        }),
      });
    } catch (_) {}
  }, [loreEnabled, setUiInvertColors, uiBorderColor, uiColorMode]);

  const [browseHoverOpen, setBrowseHoverOpen] = useState(false);
  const [browseSearchOpen, setBrowseSearchOpen] = useState(false);
  const [browseSearchValue, setBrowseSearchValue] = useState('');
  const [hoverEnabled, setHoverEnabled] = useState(false);
  const [instantSearchResults, setInstantSearchResults] = useState([]);
  const [instantSearchLoading, setInstantSearchLoading] = useState(false);
  const [kebabOpen, setKebabOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchValue, setMobileSearchValue] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [drawerPulse, setDrawerPulse] = useState(null);
  const [drawerIntensity, setDrawerIntensity] = useState('ambient');

  const mobileDrawerRef = useRef(null);
  const mobileScrollerRef = useRef(null);
  const mobileSheetRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const mobileStudioRef = useRef(null);

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyUnreadCount, setNotifyUnreadCount] = useState(0);
  const [dmUnreadCount, setDmUnreadCount] = useState(0);
  const [notifyItems, setNotifyItems] = useState([]);
  const [notifyStatus, setNotifyStatus] = useState('idle');
  const [signingOut, setSigningOut] = useState(false);

  const browseRef = useRef(null);
  const browseTriggerRef = useRef(null);
  const browseMenuRef = useRef(null);
  const browseCloseTimerRef = useRef(null);
  const avatarRef = useRef(null);
  const kebabRef = useRef(null);
  const kebabTriggerRef = useRef(null);
  const kebabMenuRef = useRef(null);

  const closeBrowsePreview = useCallback(() => {
    if (browseCloseTimerRef.current) {
      clearTimeout(browseCloseTimerRef.current);
      browseCloseTimerRef.current = null;
    }
    setBrowseHoverOpen(false);
    setBrowseSearchOpen(false);
    setBrowseSearchValue('');
  }, []);

  const closeUserMiniMenu = useCallback(() => {
    setKebabOpen(false);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (navDisabled) return;
    setNotifyStatus('loading');
    try {
      const res = await fetch('/api/notifications', { method: 'GET', cache: 'no-store' });
      const payload = await res.json();
      setNotifyUnreadCount(
        payload.generalUnreadCount !== undefined
          ? Number(payload.generalUnreadCount || 0)
          : Number(payload.unreadCount || 0)
      );
      setDmUnreadCount(Number(payload.dmUnreadCount || 0));
      setNotifyItems(Array.isArray(payload.items) ? payload.items : []);
      setNotifyStatus('idle');
    } catch (e) {
      setNotifyStatus('error');
    }
  }, [navDisabled]);

  useEffect(() => {
    if (navDisabled) return undefined;
    let mounted = true;
    let lastFetchAt = 0;
    const run = async () => {
      if (!mounted || (typeof document !== 'undefined' && document.hidden)) return;
      lastFetchAt = Date.now();
      await refreshNotifications();
    };
    run();
    const id = setInterval(run, 180000);
    const onVisibility = () => {
      if (!document.hidden && Date.now() - lastFetchAt > 60000) {
        run();
      }
    };
    const onExternalUpdate = () => {
      if (mounted) refreshNotifications();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('errl:messages-updated', onExternalUpdate);
    window.addEventListener('errl:notifications-updated', onExternalUpdate);
    return () => {
      mounted = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('errl:messages-updated', onExternalUpdate);
      window.removeEventListener('errl:notifications-updated', onExternalUpdate);
    };
  }, [navDisabled, refreshNotifications]);

  useEffect(() => {
    const syncIntensity = () => setDrawerIntensity(detectCurrentIntensityTier());
    syncIntensity();
    window.addEventListener('errl:fx-changed', syncIntensity);
    window.addEventListener(BORDER_FX_EVENT, syncIntensity);
    return () => {
      window.removeEventListener('errl:fx-changed', syncIntensity);
      window.removeEventListener(BORDER_FX_EVENT, syncIntensity);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen || drawerPulse) return undefined;
    let cancelled = false;
    fetch('/api/public/pulse')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.ok) setDrawerPulse(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mobileMenuOpen, drawerPulse]);

  useEffect(() => {
    closeBrowsePreview();
    setKebabOpen(false);
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setMobileStudioOpen(false);
    if (mobileDrawerRef.current?.open) {
      try { mobileDrawerRef.current.close(); } catch (_) {}
    }
    setNotifyOpen(false);
  }, [pathname, closeBrowsePreview]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const target = event.target;

      if (browseHoverOpen && !browseRef.current?.contains(target)) {
        closeBrowsePreview();
      }

      if (kebabOpen) {
        const inTrigger = kebabRef.current?.contains(target);
        const inMenu = kebabMenuRef.current?.contains(target);
        if (!inTrigger && !inMenu) {
          closeUserMiniMenu();
        }
      }

      if (notifyOpen) {
        const inTrigger = avatarRef.current?.contains(target);
        if (!inTrigger) setNotifyOpen(false);
      }

    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [browseHoverOpen, kebabOpen, notifyOpen, closeBrowsePreview, closeUserMiniMenu]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      const shouldRestoreBrowseFocus = browseHoverOpen;
      const shouldRestoreKebabFocus = kebabOpen;
      closeBrowsePreview();
      closeUserMiniMenu();
      setNotifyOpen(false);
      if (shouldRestoreBrowseFocus) {
        browseTriggerRef.current?.focus();
      } else if (shouldRestoreKebabFocus) {
        kebabTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [browseHoverOpen, kebabOpen, closeBrowsePreview, closeUserMiniMenu]);

  useEffect(() => () => {
    if (browseCloseTimerRef.current) {
      clearTimeout(browseCloseTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediaQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setHoverEnabled(mediaQuery.matches);
    update();
    return subscribeMediaQuery(mediaQuery, update);
  }, []);

  const libraryLinks = useMemo(() => {
    const links = [
      { href: '/announcements', label: strings.tabs.announcements },
      { href: '/events', label: strings.tabs.events },
      { href: '/devlog', label: 'Development' },
      { href: '/lobby', label: 'General' },
      { href: '/music', label: strings.tabs.music },
      { href: '/projects', label: strings.tabs.projects },
      { href: '/shitposts', label: strings.tabs.shitposts },
      { href: '/art-nostalgia', label: 'Art & Nostalgia' },
      { href: '/bugs-rant', label: 'Bugs & Rants' },
      { href: '/lore-memories', label: 'Lore & Memories' },
      ...((user?.role === 'admin' || user?.role === 'drip_nomad') ? [{ href: '/nomads', label: 'Nomads' }] : []),
    ];

    links.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));

    if (user?.role === 'drip_nomad') {
      const nomadsIndex = links.findIndex((item) => item.href === '/nomads');
      if (nomadsIndex > 0) {
        const [nomadsLink] = links.splice(nomadsIndex, 1);
        links.unshift(nomadsLink);
      }
    }

    return links;
  }, [strings, user?.role]);

  const guestLibraryLinks = useMemo(() => [
    { href: '/announcements', label: strings.tabs.announcements },
    { href: '/art-nostalgia', label: 'Art & Nostalgia' },
    { href: '/devlog', label: 'Development' },
    { href: '/lore-memories', label: 'Lore & Memories' },
    { href: '/music', label: strings.tabs.music },
    { href: '/projects', label: strings.tabs.projects },
  ], [strings]);

  const activeLibraryLinks = isSignedIn ? libraryLinks : guestLibraryLinks;

  const triggerGuestAuthMode = useCallback((nextMode) => {
    closeBrowsePreview();
    closeUserMiniMenu();
    if (pathname === '/') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('errl:auth-mode', { detail: { mode: nextMode, focus: true } }));
        const target = document.getElementById('auth-panel');
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    } else {
      const query = new URLSearchParams();
      if (nextMode === 'signup') query.set('mode', 'signup');
      if (pathname && pathname.startsWith('/') && pathname !== '/') {
        query.set('next', pathname);
      }
      const qs = query.toString();
      router.push(qs ? `/?${qs}` : '/');
    }
  }, [pathname, router, closeBrowsePreview, closeUserMiniMenu]);

  useEffect(() => {
    if (!browseHoverOpen || !browseSearchOpen || navDisabled) {
      setInstantSearchResults([]);
      setInstantSearchLoading(false);
      return undefined;
    }
    const q = browseSearchValue.trim();
    if (q.length < 2) {
      setInstantSearchResults([]);
      setInstantSearchLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setInstantSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Search failed');
        const payload = await res.json();
        setInstantSearchResults(Array.isArray(payload.results) ? payload.results : []);
      } catch (err) {
        if (err?.name !== 'AbortError') setInstantSearchResults([]);
      } finally {
        setInstantSearchLoading(false);
      }
    }, 240);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [browseHoverOpen, browseSearchValue, browseSearchOpen, navDisabled]);

  const handleForumSearchSubmit = (event) => {
    event.preventDefault();
    if (navDisabled) return;
    const trimmed = browseSearchValue.trim();
    if (!trimmed) return;
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    closeBrowsePreview();
  };

  const notificationLabel = useMemo(() => {
    if (notifyUnreadCount > 0) return `Notifications (${notifyUnreadCount})`;
    return 'Notifications';
  }, [notifyUnreadCount]);

  const messagesLabel = useMemo(() => {
    if (dmUnreadCount > 0) return `Messages (${dmUnreadCount} unread)`;
    return 'Messages';
  }, [dmUnreadCount]);

  const openMobileDrawer = useCallback(async () => {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer || !scroller) return;
    setNotifyOpen(false);
    closeBrowsePreview();
    closeUserMiniMenu();
    if (!drawer.open) {
      try { drawer.showModal(); } catch (_) { drawer.setAttribute('open', ''); }
    }
    setMobileMenuOpen(true);
    if (typeof CSS === 'undefined' || !CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }, [closeBrowsePreview, closeUserMiniMenu]);

  const closeMobileDrawer = useCallback(() => {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer?.open) return;
    if (scroller) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    } else {
      try { drawer.close(); } catch (_) {}
      setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setMobileStudioOpen(false);
    }
  }, []);

  useEffect(() => {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    const sheet = mobileSheetRef.current;
    if (!drawer || !scroller || !sheet) return undefined;

    const visibleThreshold = 1 / Math.max(window.innerWidth || 360, 1);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry || !drawer.open) return;
        if (entry.intersectionRatio < visibleThreshold) {
          try { drawer.close(); } catch (_) {}
          setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setMobileStudioOpen(false);
        } else if (entry.intersectionRatio >= 0.99) {
          setMobileMenuOpen(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 0.99, 1] },
    );
    observer.observe(sheet);

    const onScrollFallback = () => {
      if (!sheet.offsetWidth) return;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
      drawer.style.setProperty('--drawer-backdrop', String(ratio));
    };
    const needsBackdropFallback = typeof CSS === 'undefined' || !CSS.supports('animation-timeline: scroll()');
    if (needsBackdropFallback) {
      scroller.addEventListener('scroll', onScrollFallback, { passive: true });
    }

    return () => {
      observer.disconnect();
      if (needsBackdropFallback) scroller.removeEventListener('scroll', onScrollFallback);
    };
  }, [isSignedIn]);

  const scrollFoldIntoView = useCallback((el) => {
    if (!el || typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {}
    });
  }, []);

  const handleMobileSearchToggle = useCallback(() => {
    setMobileSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          mobileSearchInputRef.current?.focus();
        });
      } else {
        setMobileSearchValue('');
      }
      return next;
    });
  }, []);

  const handleMobileSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = mobileSearchValue.trim();
    if (!trimmed) return;
    closeMobileDrawer();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    setMobileSearchValue('');
    setMobileSearchOpen(false);
  };

  const handleSignOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    setNotifyOpen(false);
    closeBrowsePreview();
    closeUserMiniMenu();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (_) {
      // Keep redirect flow even if logout request fails.
    }
    if (typeof window !== 'undefined') {
      window.location.href = 'https://forum.errl.wtf';
    }
  }, [signingOut, closeBrowsePreview, closeUserMiniMenu]);

  const userAccentHex = useMemo(() => {
    if (!user?.username) return '#34E1FF';
    const idx = getStableUsernameColorIndex(user.username, user.preferred_username_color_index ?? null);
    return USERNAME_HEX_PALETTE[idx] || '#34E1FF';
  }, [user?.username, user?.preferred_username_color_index]);

  const userRoleMeta = useMemo(
    () => ROLE_META[String(user?.role || 'user').toLowerCase()] || ROLE_META.user,
    [user?.role],
  );

  const userMoodAccent = useMemo(
    () => getMoodAccentColor(user?.profile_mood_text || ''),
    [user?.profile_mood_text],
  );

  const styleSummaryLabel = useMemo(() => {
    const modeLabel = uiColorMode === 1 ? 'Mono' : uiColorMode === 2 ? 'Neon' : 'Rainbow';
    const tierLabel = FX_INTENSITY_TIERS.find((t) => t.id === drawerIntensity)?.label || 'Custom';
    return `${modeLabel} · ${tierLabel}`;
  }, [uiColorMode, drawerIntensity]);

  return (
    <>
      <header className={`site-header ${isSignedIn ? '' : 'site-header--guest'}`.trim()}>
        <div className="site-header__inner">
        <div className="header-left">
          <Link href="/" prefetch={false} className="header-brand" aria-label="Errl Forum Home">
            <ForumLogo variant="header" as="span" showText={false} interactive={false} />
            <div className="header-brand-text">
              <h1 className="forum-title forum-title--header">Errl Forum</h1>
              <span className="forum-description forum-description--header">{subtitle}</span>
            </div>
          </Link>
        </div>

        <div className="header-center">
          <nav className="header-nav" aria-label="Primary">
            <Link
              href={isSignedIn ? '/?home=1' : '/'}
              prefetch={false}
              className={`header-nav-pill nav-pill-home ${isActivePath(pathname, '/') ? 'is-active' : ''}`}
              aria-current={isActivePath(pathname, '/') ? 'page' : undefined}
              title="Home"
              aria-label="Home"
            >
              <span className="header-nav-label">Home</span>
            </Link>
            {isSignedIn ? (
              <Link
                href="/feed"
                prefetch={false}
                className={`header-nav-pill nav-pill-feed ${isActivePath(pathname, '/feed') ? 'is-active' : ''}`}
                aria-current={isActivePath(pathname, '/feed') ? 'page' : undefined}
                title="Feed"
                aria-label="Feed"
              >
                <span className="header-nav-label">Feed</span>
              </Link>
            ) : null}
            <div
              className="header-library"
              ref={browseRef}
              onPointerEnter={(event) => {
                if (!hoverEnabled || event.pointerType === 'touch' || mobileMenuOpen) return;
                if (browseCloseTimerRef.current) {
                  clearTimeout(browseCloseTimerRef.current);
                  browseCloseTimerRef.current = null;
                }
                setNotifyOpen(false);
                closeUserMiniMenu();
                setBrowseHoverOpen(true);
              }}
              onPointerLeave={(event) => {
                if (!hoverEnabled || event.pointerType === 'touch' || browseSearchOpen) return;
                if (browseCloseTimerRef.current) {
                  clearTimeout(browseCloseTimerRef.current);
                }
                browseCloseTimerRef.current = setTimeout(() => {
                  closeBrowsePreview();
                }, 200);
              }}
              onBlur={(event) => {
                if (browseHoverOpen && event.relatedTarget && !browseRef.current?.contains(event.relatedTarget)) {
                  closeBrowsePreview();
                }
              }}
            >
              <button
                ref={browseTriggerRef}
                type="button"
                className={`header-nav-pill nav-pill-button nav-pill-library nav-pill-browse ${(browseHoverOpen || mobileMenuOpen) ? 'is-active' : ''}`}
                onClick={() => {
                  closeBrowsePreview();
                  setNotifyOpen(false);
                  closeUserMiniMenu();
                  openMobileDrawer();
                }}
                aria-expanded={browseHoverOpen || mobileMenuOpen ? 'true' : 'false'}
                aria-controls="forum-mobile-nav-drawer"
                title="Hover to preview Forum & Portal · click to open Browse panel"
                aria-label="Browse Forum and Portal"
              >
                <span className="header-nav-label">Browse</span>
                <span aria-hidden="true" className="nav-pill-caret">▾</span>
              </button>
              {browseHoverOpen ? (
                <nav
                  id="header-browse-preview"
                  className="header-library-menu"
                  ref={browseMenuRef}
                  aria-label="Browse Forum and Portal"
                >
                  <div className="header-library-head">
                    <span className="header-library-title">Browse Errl</span>
                    <div className="header-library-head-actions">
                      {isSignedIn ? (
                        <button
                          type="button"
                          className={`header-library-search-toggle ${browseSearchOpen ? 'is-active' : ''}`}
                          aria-label={browseSearchOpen ? 'Hide forum search' : 'Search forum'}
                          aria-expanded={browseSearchOpen ? 'true' : 'false'}
                          title={browseSearchOpen ? 'Hide search' : 'Search forum'}
                          onClick={() => {
                            setBrowseSearchOpen((current) => {
                              if (current) setBrowseSearchValue('');
                              return !current;
                            });
                          }}
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="11" cy="11" r="8"></circle>
                            <path d="m21 21-4.35-4.35"></path>
                          </svg>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="header-library-panel-btn"
                        onClick={() => {
                          closeBrowsePreview();
                          openMobileDrawer();
                        }}
                      >
                        Full Panel <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  </div>
                  {isSignedIn && browseSearchOpen ? (
                    <div className="header-library-search-wrap">
                      <form onSubmit={handleForumSearchSubmit} className="header-library-search-form">
                        <input
                          type="search"
                          value={browseSearchValue}
                          onChange={(event) => setBrowseSearchValue(event.target.value)}
                          placeholder="Search across the forum..."
                          className="header-library-filter"
                          aria-label="Search across the forum"
                          autoFocus
                        />
                      </form>
                      {browseSearchValue.trim().length >= 2 ? (
                        <div className="header-library-instant" role="region" aria-label="Instant search matches">
                          {instantSearchLoading ? (
                            <div className="header-library-instant__status">Searching…</div>
                          ) : instantSearchResults.length === 0 ? (
                            <div className="header-library-instant__status">No matches yet.</div>
                          ) : (
                            <>
                              {instantSearchResults.slice(0, 6).map((res) => (
                                <Link
                                  key={`${res.type}-${res.id}`}
                                  href={res.url}
                                  prefetch={false}
                                  className="header-library-instant__item"
                                  onClick={closeBrowsePreview}
                                >
                                  <span className="header-library-instant__badge">{res.type}</span>
                                  <span className="header-library-instant__title">
                                    {res.title || res.thread_title || 'Untitled'}
                                  </span>
                                </Link>
                              ))}
                              {instantSearchResults.length > 6 ? (
                                <Link
                                  href={`/search?q=${encodeURIComponent(browseSearchValue.trim())}`}
                                  prefetch={false}
                                  className="header-library-instant__more"
                                  onClick={closeBrowsePreview}
                                >
                                  View all {instantSearchResults.length} results →
                                </Link>
                              ) : null}
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="header-library-columns">
                    <div className="header-library-col header-library-col--forum" aria-label="Forum rooms">
                      <span className="header-library-col-heading header-library-col-heading--forum">
                        {isSignedIn ? 'Forum Rooms' : 'Public Rooms'}
                      </span>
                      <div className="header-library-list">
                        {activeLibraryLinks.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            prefetch={false}
                            className={isActivePath(pathname, item.href) ? 'active' : ''}
                            aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}
                            onClick={closeBrowsePreview}
                          >
                            <span className="header-library-item-label">{item.label}</span>
                          </Link>
                        ))}
                      </div>
                      {!isSignedIn ? (
                        <button
                          type="button"
                          className="header-library-guest-note"
                          onClick={() => triggerGuestAuthMode('login')}
                        >
                          Sign in for Feed &amp; Lobby →
                        </button>
                      ) : null}
                    </div>
                    <div className="header-library-col header-library-col--portal" aria-label="Errl Portal">
                      <span className="header-library-col-heading header-library-col-heading--portal">
                        Errl Portal
                      </span>
                      <div className="header-library-list header-library-portal-list">
                        <a href="https://errl.wtf/" className="header-library-portal-link">
                          <span className="header-library-item-label">Portal Home ↗</span>
                        </a>
                        <a href="https://errl.wtf/gallery/" className="header-library-portal-link">
                          <span className="header-library-item-label">Gallery ↗</span>
                        </a>
                        <a href="https://errl.wtf/studio/" className="header-library-portal-link">
                          <span className="header-library-item-label">Studio &amp; Tools ↗</span>
                        </a>
                        <a href="https://errl.wtf/errl-designer/" className="header-library-portal-link">
                          <span className="header-library-item-label">Errl Designer ↗</span>
                        </a>
                        <a href="https://errl.wtf/about/" className="header-library-portal-link">
                          <span className="header-library-item-label">About &amp; Lore ↗</span>
                        </a>
                        {isSignedIn && (isAdmin || user?.role === 'drip_nomad') ? (
                          <a href="https://errl.wtf/assets/" className="header-library-portal-link">
                            <span className="header-library-item-label">Element Vault ↗</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </nav>
              ) : null}
            </div>
          </nav>
        </div>

        <div className="header-right">
          {isSignedIn ? (
            <div className="header-avatar" ref={avatarRef}>
              <div id="site-header-page-actions" className="header-page-actions" />
              <GlobalNewPostButton
                label="New Post"
                compact={true}
                isAdmin={isAdmin}
                canViewNomads={user?.role === 'admin' || user?.role === 'drip_nomad'}
                disabled={needsAccountSetup}
                className="header-new-post-btn"
              />
              <Link
                href="/messages"
                prefetch={false}
                className={`header-icon-button header-icon-button--messages ${isActivePath(pathname, '/messages') ? 'is-active' : ''}`}
                aria-label={messagesLabel}
                title={messagesLabel}
                onClick={() => {
                  setNotifyOpen(false);
                  closeBrowsePreview();
                  closeUserMiniMenu();
                }}
              >
                <span className="header-icon-glyph" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                {dmUnreadCount > 0 ? (
                  <span className="header-icon-badge" aria-hidden="true">
                    {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                  </span>
                ) : null}
              </Link>
              <button
                type="button"
                className={`header-icon-button header-icon-button--notifications ${notifyOpen ? 'is-active' : ''}`}
                onClick={async () => {
                  const next = !notifyOpen;
                  setNotifyOpen(next);
                  closeBrowsePreview();
                  closeUserMiniMenu();
                  if (next) await refreshNotifications();
                }}
                aria-label={notificationLabel}
                title={notificationLabel}
                aria-expanded={notifyOpen ? 'true' : 'false'}
              >
                <span className="header-icon-glyph" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </span>
                {notifyUnreadCount > 0 ? (
                  <span className="header-icon-badge" aria-hidden="true">
                    {notifyUnreadCount > 99 ? '99+' : notifyUnreadCount}
                  </span>
                ) : null}
              </button>
              <NotificationsMenu
                open={notifyOpen}
                onClose={() => setNotifyOpen(false)}
                unreadCount={notifyUnreadCount}
                items={notifyItems}
                status={notifyStatus}
                user={user}
                onRefresh={refreshNotifications}
                onMarkRead={async (id) => {
                  try {
                    const res = await fetch('/api/notifications/read', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id })
                    });
                    if (res.ok) {
                      setNotifyItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: true } : n)));
                      setNotifyUnreadCount((prev) => Math.max(0, prev - 1));
                      await refreshNotifications();
                    }
                  } catch (e) {
                    // ignore
                  }
                }}
                onMarkAllRead={async () => {
                  try {
                    const res = await fetch('/api/notifications/read', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ all: true })
                    });
                    if (res.ok) {
                      setNotifyUnreadCount(0);
                      setNotifyItems((prev) => prev.map((n) => ({ ...n, read_at: true })));
                      await refreshNotifications();
                    }
                  } catch (e) {
                    // ignore
                  }
                }}
                onClearAll={async () => {
                  try {
                    const res = await fetch('/api/notifications/clear', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' }
                    });
                    if (res.ok) {
                      setNotifyUnreadCount(0);
                      setNotifyItems([]);
                    }
                  } catch (e) {
                    // ignore
                  }
                }}
              />
            </div>
          ) : (
            <div className="header-guest-actions">
              <a
                href="https://errl.wtf/"
                className="header-nav-pill header-guest-portal-link"
                title="Back to errl.wtf Portal"
              >
                <span className="header-nav-label">Portal ↗</span>
              </a>
              {pathname === '/' ? (
                <button
                  type="button"
                  className="header-nav-pill header-guest-cta"
                  onClick={() => triggerGuestAuthMode('signup')}
                  title="Create a new Errl Forum account"
                >
                  <span className="header-nav-label">Create account</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="header-nav-pill is-active header-guest-cta"
                  onClick={() => triggerGuestAuthMode('login')}
                  title="Sign in or create an account"
                >
                  <span className="header-nav-label">Sign in</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            className="header-icon-button header-mobile-menu-btn"
            onClick={openMobileDrawer}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen ? 'true' : 'false'}
            aria-controls="forum-mobile-nav-drawer"
            title="Menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <div className="header-kebab" ref={kebabRef}>
            <button
              ref={kebabTriggerRef}
              type="button"
              className={`header-icon-button ${kebabOpen ? 'is-active' : ''}`}
              onClick={() => {
                setNotifyOpen(false);
                closeBrowsePreview();
                setKebabOpen((current) => !current);
              }}
              aria-label="Account & quick menu"
              title="Account & Quick Menu"
              aria-expanded={kebabOpen ? 'true' : 'false'}
              aria-controls="header-user-menu"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="2"></circle>
                <circle cx="12" cy="12" r="2"></circle>
                <circle cx="12" cy="19" r="2"></circle>
              </svg>
            </button>
            {kebabOpen ? (
              <div
                id="header-user-menu"
                className="header-menu header-user-mini"
                ref={kebabMenuRef}
                role="region"
                aria-label="Account overview and quick options"
                style={
                  isSignedIn && user?.username
                    ? {
                        '--user-mini-accent': userAccentHex,
                        '--user-mini-role-color': userRoleMeta.color,
                        '--user-mini-mood-accent': userMoodAccent,
                      }
                    : undefined
                }
              >
                {isSignedIn && user?.username ? (
                  <>
                    <div className="header-user-mini__overview">
                      <Link
                        href={`/profile/${encodeURIComponent(user.username)}`}
                        prefetch={false}
                        className="header-user-mini__avatar-link"
                        aria-label={`View ${user.username}'s profile`}
                        onClick={closeUserMiniMenu}
                      >
                        {user.avatar_key ? (
                          <AvatarImage
                            avatarKey={user.avatar_key}
                            alt={`${user.username} avatar`}
                            width={38}
                            height={38}
                            style={{ width: '100%', height: '100%' }}
                            className="header-user-mini__avatar"
                          />
                        ) : (
                          <ErrlFaceSvg size={34} />
                        )}
                      </Link>
                      <div className="header-user-mini__meta">
                        <div className="header-user-mini__name-row">
                          <Link
                            href={`/profile/${encodeURIComponent(user.username)}`}
                            prefetch={false}
                            className="header-user-mini__handle"
                            onClick={closeUserMiniMenu}
                          >
                            @<Username
                              name={user.username}
                              preferredColorIndex={user.preferred_username_color_index}
                              href={false}
                            />
                          </Link>
                          <span className="header-user-mini__role">{userRoleMeta.label}</span>
                        </div>
                        {(user.profile_mood_text || user.profile_mood_emoji) ? (
                          <span className="header-user-mini__mood">
                            <span aria-hidden="true">{user.profile_mood_emoji || '✨'}</span>{' '}
                            <span>{user.profile_mood_text}</span>
                          </span>
                        ) : null}
                        {user.profile_headline ? (
                          <span className="header-user-mini__status" title={user.profile_headline}>
                            {user.profile_headline}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="header-user-mini__chips" role="group" aria-label="Quick actions">
                      <Link
                        href={`/profile/${encodeURIComponent(user.username)}`}
                        prefetch={false}
                        className="header-user-mini__chip header-user-mini__chip--primary"
                        onClick={closeUserMiniMenu}
                      >
                        Profile
                      </Link>
                      <Link
                        href="/messages"
                        prefetch={false}
                        className="header-user-mini__chip"
                        onClick={closeUserMiniMenu}
                      >
                        Messages
                        {dmUnreadCount > 0 ? (
                          <span className="header-user-mini__badge" aria-label={`${dmUnreadCount} unread`}>
                            {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                          </span>
                        ) : null}
                      </Link>
                      <Link
                        href="/account?tab=profile&subtab=avatar"
                        prefetch={false}
                        className="header-user-mini__chip"
                        onClick={closeUserMiniMenu}
                      >
                        Edit Avatar
                      </Link>
                      <a
                        href="https://errl.wtf/errl-designer/"
                        className="header-user-mini__chip"
                        onClick={closeUserMiniMenu}
                      >
                        Edit Errl ↗
                      </a>
                    </div>

                    <div className="header-user-mini__list" role="group" aria-label="Quick options">
                      <Link
                        href="/account?tab=profile"
                        prefetch={false}
                        className="header-user-mini__row"
                        onClick={closeUserMiniMenu}
                      >
                        <span>Edit Profile</span>
                      </Link>
                      <Link
                        href="/account?tab=account"
                        prefetch={false}
                        className="header-user-mini__row"
                        onClick={closeUserMiniMenu}
                      >
                        <span>Account</span>
                      </Link>
                      <Link
                        href="/account?tab=settings"
                        prefetch={false}
                        className="header-user-mini__row"
                        onClick={closeUserMiniMenu}
                      >
                        <span>FX &amp; Style</span>
                        <span className="header-user-mini__row-meta">{styleSummaryLabel}</span>
                      </Link>
                      <button
                        type="button"
                        className="header-user-mini__row"
                        onClick={() => {
                          closeUserMiniMenu();
                          openMobileDrawer();
                        }}
                      >
                        <span>Browse Panel</span>
                        <span className="header-user-mini__row-meta" aria-hidden="true">↗</span>
                      </button>
                    </div>

                    {(isAdmin || user?.role === 'drip_nomad') ? (
                      <div className="header-user-mini__admin">
                        <span className="header-user-mini__admin-label">
                          {isAdmin ? 'Admin & Vault' : 'Vault'}
                        </span>
                        <div className="header-user-mini__admin-links">
                          {isAdmin ? (
                            <>
                              <Link
                                href="/admin"
                                prefetch={false}
                                className="header-user-mini__admin-chip"
                                onClick={closeUserMiniMenu}
                              >
                                Admin Panel
                              </Link>
                              <Link
                                href="/admin/moderation"
                                prefetch={false}
                                className="header-user-mini__admin-chip"
                                onClick={closeUserMiniMenu}
                              >
                                Mod Queue
                              </Link>
                            </>
                          ) : null}
                          <a
                            href="https://errl.wtf/assets/"
                            className="header-user-mini__admin-chip"
                            onClick={closeUserMiniMenu}
                          >
                            Element Vault ↗
                          </a>
                        </div>
                      </div>
                    ) : null}

                    <div className="header-user-mini__foot">
                      <Link
                        href="/devlog"
                        prefetch={false}
                        className="header-user-mini__foot-link"
                        onClick={closeUserMiniMenu}
                      >
                        Changelog
                      </Link>
                      <button
                        type="button"
                        className="header-user-mini__signout"
                        onClick={handleSignOut}
                        disabled={signingOut}
                      >
                        {signingOut ? 'Signing out…' : 'Sign out'}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="header-user-mini__overview header-user-mini__overview--guest">
                      <span className="header-user-mini__avatar-link" aria-hidden="true">
                        <ErrlFaceSvg size={32} />
                      </span>
                      <div className="header-user-mini__meta">
                        <strong className="header-user-mini__guest-title">Errl Account</strong>
                        <span className="header-user-mini__status">
                          One login for Portal + Forum — sync your avatar &amp; FX.
                        </span>
                      </div>
                    </div>
                    <div className="header-user-mini__chips" role="group" aria-label="Account actions">
                      <button
                        type="button"
                        className="header-user-mini__chip header-user-mini__chip--primary"
                        onClick={() => triggerGuestAuthMode('login')}
                      >
                        Sign in
                      </button>
                      <button
                        type="button"
                        className="header-user-mini__chip"
                        onClick={() => triggerGuestAuthMode('signup')}
                      >
                        Create account
                      </button>
                    </div>
                    <div className="header-user-mini__list" role="group" aria-label="Quick options">
                      <button
                        type="button"
                        className="header-user-mini__row"
                        onClick={() => {
                          closeUserMiniMenu();
                          openMobileDrawer();
                        }}
                      >
                        <span>Browse Panel</span>
                        <span className="header-user-mini__row-meta" aria-hidden="true">↗</span>
                      </button>
                      <a
                        href="https://errl.wtf/"
                        className="header-user-mini__row"
                        onClick={closeUserMiniMenu}
                      >
                        <span>Errl Portal</span>
                        <span className="header-user-mini__row-meta" aria-hidden="true">↗</span>
                      </a>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>

        </div>
      </div>
      </header>

      <HeaderSetupBanner needsSetup={needsAccountSetup} />
      <dialog
          id="forum-mobile-nav-drawer"
          className="mobile-nav-drawer"
          ref={mobileDrawerRef}
          aria-label="Errl Ecosystem Browse menu"
          onClick={(event) => {
            if (mobileSheetRef.current && !mobileSheetRef.current.contains(event.target)) {
              closeMobileDrawer();
            }
          }}
          onCancel={(event) => {
            if (event.cancelable) {
              event.preventDefault();
              closeMobileDrawer();
            } else {
              setMobileMenuOpen(false);
              setMobileSearchOpen(false);
              setMobileStudioOpen(false);
            }
          }}
        >
          <div className="mobile-nav-drawer__scroller" ref={mobileScrollerRef}>
            <nav className="mobile-nav-drawer__sheet" ref={mobileSheetRef} aria-label="Errl Ecosystem navigation">
              <div className="mobile-nav-drawer__head">
                <div className="mobile-nav-drawer__brand">
                  <span className="mobile-nav-drawer__kicker">Errl Ecosystem</span>
                  <strong className="mobile-nav-drawer__title">Browse Portal &amp; Forum</strong>
                </div>
                <div className="mobile-nav-drawer__head-actions">
                  {isSignedIn ? (
                    <button
                      type="button"
                      className={`mobile-nav-drawer__icon-btn ${mobileSearchOpen ? 'is-active' : ''}`}
                      onClick={handleMobileSearchToggle}
                      aria-label={mobileSearchOpen ? 'Hide search' : 'Search forum'}
                      aria-expanded={mobileSearchOpen ? 'true' : 'false'}
                      title="Search"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.35-4.35" />
                      </svg>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="mobile-nav-drawer__close"
                    onClick={closeMobileDrawer}
                    aria-label="Close browse menu"
                    autoFocus
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="mobile-nav-drawer__search-wrap">
                {isSignedIn && mobileSearchOpen ? (
                  <form className="mobile-nav-drawer__search" onSubmit={handleMobileSearchSubmit}>
                    <input
                      ref={mobileSearchInputRef}
                      type="search"
                      value={mobileSearchValue}
                      onChange={(e) => setMobileSearchValue(e.target.value)}
                      placeholder="Search posts, rooms, people…"
                      aria-label="Search forum"
                    />
                  </form>
                ) : null}

                {isSignedIn && user?.username ? (
                  <div className="mobile-nav-mini">
                    {user.avatar_key ? (
                      <span className="mobile-nav-mini__avatar-wrap">
                        <AvatarImage
                          avatarKey={user.avatar_key}
                          alt={`${user.username} avatar`}
                          width={34}
                          height={34}
                          style={{ width: '100%', height: '100%' }}
                          className="mobile-nav-mini__avatar"
                        />
                      </span>
                    ) : (
                      <span className="mobile-nav-mini__avatar-wrap mobile-nav-mini__avatar-wrap--svg" aria-hidden="true">
                        <ErrlFaceSvg size={30} />
                      </span>
                    )}
                    <div className="mobile-nav-mini__body">
                      <div className="mobile-nav-mini__top">
                        <span className="mobile-nav-mini__hi">
                          Hi,{' '}
                          <Username
                            name={user.username}
                            preferredColorIndex={user.preferred_username_color_index}
                            className="mobile-nav-mini__name"
                          />
                        </span>
                        <button
                          type="button"
                          className="mobile-nav-mini__signout"
                          onClick={handleSignOut}
                          disabled={signingOut}
                        >
                          {signingOut ? '…' : 'Sign out'}
                        </button>
                      </div>
                      <div className="mobile-nav-mini__links">
                        <Link
                          href={`/profile/${encodeURIComponent(user.username)}`}
                          prefetch={false}
                          className="mobile-nav-mini__chip"
                          onClick={() => closeMobileDrawer()}
                        >
                          Profile
                        </Link>
                        <Link
                          href="/account?tab=account"
                          prefetch={false}
                          className="mobile-nav-mini__chip"
                          onClick={() => closeMobileDrawer()}
                        >
                          Account
                        </Link>
                        <a
                          href="https://errl.wtf/errl-designer/"
                          className="mobile-nav-mini__chip"
                        >
                          Edit Errl ↗
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mobile-nav-mini mobile-nav-mini--guest">
                    <span className="mobile-nav-mini__avatar-wrap mobile-nav-mini__avatar-wrap--svg" aria-hidden="true">
                      <ErrlFaceSvg size={30} />
                    </span>
                    <div className="mobile-nav-mini__body">
                      <span className="mobile-nav-mini__hi">Welcome to Errl Forum</span>
                      <div className="mobile-nav-mini__links">
                        <button
                          type="button"
                          className="mobile-nav-mini__chip mobile-nav-mini__chip--primary"
                          onClick={() => {
                            closeMobileDrawer();
                            triggerGuestAuthMode('login');
                          }}
                        >
                          Sign in
                        </button>
                        <button
                          type="button"
                          className="mobile-nav-mini__chip"
                          onClick={() => {
                            closeMobileDrawer();
                            triggerGuestAuthMode('signup');
                          }}
                        >
                          Create account
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mobile-nav-drawer__body">
                <section className="mobile-nav-group mobile-nav-group--core">
                  <details
                    className="mobile-nav-fold mobile-nav-fold--portal"
                    open
                    onToggle={(e) => {
                      if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                    }}
                  >
                    <summary className="mobile-nav-fold__summary">
                      <span className="mobile-nav-fold__label">Portal</span>
                      <span className="mobile-nav-fold__count">4</span>
                    </summary>
                    <div className="mobile-nav-fold__list">
                      <div className="mobile-nav-grid">
                        <a href="https://errl.wtf/" className="mobile-nav-card">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">Home</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">Cosmic landing &amp; Phone</span>
                        </a>
                        <a href="https://errl.wtf/gallery/" className="mobile-nav-card">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">Gallery</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">315 works · 8 collections</span>
                        </a>
                        <button
                          type="button"
                          className={`mobile-nav-card mobile-nav-card--expand ${mobileStudioOpen ? 'is-open' : ''}`}
                          aria-expanded={mobileStudioOpen ? 'true' : 'false'}
                          onClick={() => {
                            setMobileStudioOpen((prev) => {
                              const next = !prev;
                              if (next) {
                                window.requestAnimationFrame(() => scrollFoldIntoView(mobileStudioRef.current));
                              }
                              return next;
                            });
                          }}
                        >
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">Studio</span>
                            <span className="mobile-nav-card__caret" aria-hidden="true">▾</span>
                          </span>
                          <span className="mobile-nav-card__desc">Tools, Designer &amp; toys</span>
                        </button>
                        <a href="https://errl.wtf/about/" className="mobile-nav-card">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">About</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">Errl lore &amp; continuum</span>
                        </a>
                      </div>
                      {mobileStudioOpen ? (
                        <div className="mobile-nav-studio-inline" ref={mobileStudioRef}>
                          <a href="https://errl.wtf/studio/" className="mobile-nav-pill-link">Studio Hub ↗</a>
                          <a href="https://errl.wtf/errl-designer/" className="mobile-nav-pill-link">Errl Designer ↗</a>
                          <a href="https://errl.wtf/studio/bubble-blitz/" className="mobile-nav-pill-link">Bubble Blitz ↗</a>
                          <a href="https://errl.wtf/studio/limewire-simulator/" className="mobile-nav-pill-link">LimeWire ↗</a>
                        </div>
                      ) : null}
                    </div>
                  </details>
                </section>

                <section className="mobile-nav-group mobile-nav-group--community">
                  <h3 className="mobile-nav-group__title">Community &amp; Forum</h3>
                  <div className="mobile-nav-grid">
                    <Link
                      href={isSignedIn ? '/?home=1' : '/'}
                      prefetch={false}
                      className={`mobile-nav-pill-link ${isActivePath(pathname, '/') ? 'is-active' : ''}`}
                      onClick={() => closeMobileDrawer()}
                    >
                      Forum Home
                    </Link>
                    {isSignedIn ? (
                      <Link
                        href="/feed"
                        prefetch={false}
                        className={`mobile-nav-pill-link ${isActivePath(pathname, '/feed') ? 'is-active' : ''}`}
                        onClick={() => closeMobileDrawer()}
                      >
                        Forum Feed
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="mobile-nav-pill-link"
                        onClick={() => {
                          closeMobileDrawer();
                          triggerGuestAuthMode('signup');
                        }}
                      >
                        Join Forum
                      </button>
                    )}
                  </div>

                  <details
                    className="mobile-nav-fold"
                    open
                    onToggle={(e) => {
                      if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                    }}
                  >
                    <summary className="mobile-nav-fold__summary">
                      <span className="mobile-nav-fold__label">{isSignedIn ? 'Forum Rooms' : 'Public Rooms'}</span>
                      <span className="mobile-nav-fold__count">{activeLibraryLinks.length}</span>
                    </summary>
                    <div className="mobile-nav-grid mobile-nav-fold__list">
                      {activeLibraryLinks.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={false}
                          className={`mobile-nav-pill-link ${isActivePath(pathname, item.href) ? 'is-active' : ''}`}
                          onClick={() => closeMobileDrawer()}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </details>

                  {Array.isArray(drawerPulse?.latest) && drawerPulse.latest.length > 0 ? (
                    <details
                      className="mobile-nav-fold"
                      onToggle={(e) => {
                        if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                      }}
                    >
                      <summary className="mobile-nav-fold__summary">
                        <span className="mobile-nav-fold__label">Recent Forum Posts</span>
                        <span className="mobile-nav-fold__count">
                          {drawerPulse.latest.length === 1 ? '1 post' : `${drawerPulse.latest.length} posts`}
                        </span>
                      </summary>
                      <div className="mobile-nav-fold__list mobile-nav-pulse-list">
                        {drawerPulse.latest.slice(0, 5).map((item, idx) => {
                          const relHref = String(item.url || '').replace(/^https?:\/\/forum\.errl\.wtf/, '') || '/';
                          return (
                            <Link
                              key={`${relHref}-${idx}`}
                              href={relHref}
                              prefetch={false}
                              className="mobile-nav-pulse-item"
                              onClick={() => closeMobileDrawer()}
                            >
                              <span className="mobile-nav-pulse-item__title">{item.title}</span>
                              <span className="mobile-nav-pulse-item__meta">
                                {item.section} · by {item.author}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}

                  {drawerPulse?.stats ? (
                    <details
                      className="mobile-nav-fold"
                      onToggle={(e) => {
                        if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                      }}
                    >
                      <summary className="mobile-nav-fold__summary">
                        <span className="mobile-nav-fold__label">Community Activity</span>
                        <span className="mobile-nav-fold__count">
                          {(drawerPulse.stats.recentPosts24h || 0) + (drawerPulse.stats.recentReplies24h || 0)} · 24h
                        </span>
                      </summary>
                      <div className="mobile-nav-fold__list mobile-nav-pulse-list">
                        <div className="mobile-nav-pulse-stats">
                          <div className="mobile-nav-pulse-stat">
                            <strong>{drawerPulse.stats.members || 0}</strong>
                            <span>Members</span>
                          </div>
                          <div className="mobile-nav-pulse-stat">
                            <strong>{drawerPulse.stats.totalPosts || 0}</strong>
                            <span>Posts</span>
                          </div>
                          <div className="mobile-nav-pulse-stat">
                            <strong>{drawerPulse.stats.recentPosts24h || 0}p · {drawerPulse.stats.recentReplies24h || 0}r</strong>
                            <span>Last 24h</span>
                          </div>
                        </div>
                        {Array.isArray(drawerPulse.activity?.recentReplies) && drawerPulse.activity.recentReplies.length > 0 ? (
                          drawerPulse.activity.recentReplies.slice(0, 3).map((rep, idx) => {
                            const relHref = String(rep.url || '').replace(/^https?:\/\/forum\.errl\.wtf/, '') || '/';
                            return (
                              <Link
                                key={`rep-${relHref}-${idx}`}
                                href={relHref}
                                prefetch={false}
                                className="mobile-nav-pulse-item"
                                onClick={() => closeMobileDrawer()}
                              >
                                <span className="mobile-nav-pulse-item__meta">
                                  @{rep.author} {rep.kind === 'reply' ? 'replied on' : 'commented on'}
                                </span>
                                <span className="mobile-nav-pulse-item__title">{rep.postTitle}</span>
                              </Link>
                            );
                          })
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {Array.isArray(drawerPulse?.upcomingEvents) && drawerPulse.upcomingEvents.length > 0 ? (
                    <details
                      className="mobile-nav-fold"
                      onToggle={(e) => {
                        if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                      }}
                    >
                      <summary className="mobile-nav-fold__summary">
                        <span className="mobile-nav-fold__label">Upcoming Events</span>
                        <span className="mobile-nav-fold__count">{drawerPulse.upcomingEvents.length}</span>
                      </summary>
                      <div className="mobile-nav-fold__list mobile-nav-pulse-list">
                        {drawerPulse.upcomingEvents.slice(0, 3).map((ev, idx) => {
                          const relHref = String(ev.url || '').replace(/^https?:\/\/forum\.errl\.wtf/, '') || '/events';
                          return (
                            <Link
                              key={`ev-${relHref}-${idx}`}
                              href={relHref}
                              prefetch={false}
                              className="mobile-nav-pulse-item"
                              onClick={() => closeMobileDrawer()}
                            >
                              <span className="mobile-nav-pulse-item__title">{ev.title}</span>
                              {ev.section ? <span className="mobile-nav-pulse-item__meta">{ev.section}</span> : null}
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}

                  {isSignedIn ? (
                    <details
                      className="mobile-nav-fold"
                      onToggle={(e) => {
                        if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                      }}
                    >
                      <summary className="mobile-nav-fold__summary">
                        <span className="mobile-nav-fold__label">Account &amp; Messages</span>
                      </summary>
                      <div className="mobile-nav-grid mobile-nav-fold__list">
                        <Link
                          href="/messages"
                          prefetch={false}
                          className={`mobile-nav-pill-link ${isActivePath(pathname, '/messages') ? 'is-active' : ''}`}
                          onClick={() => closeMobileDrawer()}
                        >
                          Messages{dmUnreadCount > 0 ? ` (${dmUnreadCount > 99 ? '99+' : dmUnreadCount})` : ''}
                        </Link>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=profile'); }}>
                          Edit Profile
                        </button>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=profile&subtab=avatar'); }}>
                          Edit Avatar
                        </button>
                        {isAdmin ? (
                          <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/admin'); }}>
                            Admin Panel
                          </button>
                        ) : null}
                        <button type="button" className="mobile-nav-pill-link mobile-nav-link--danger" onClick={handleSignOut} disabled={signingOut}>
                          {signingOut ? 'Signing out…' : 'Sign out'}
                        </button>
                      </div>
                    </details>
                  ) : null}
                </section>
              </div>

              <div className="mobile-nav-drawer__foot">
                {isSignedIn && (isAdmin || user?.role === 'drip_nomad') ? (
                  <section className="mobile-nav-group mobile-nav-group--vault">
                    <h3 className="mobile-nav-group__title">Admin &amp; Nomads</h3>
                    <a href="https://errl.wtf/assets/" className="mobile-nav-pill-link">
                      <span>Element Vault</span>
                      <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                    </a>
                  </section>
                ) : null}

                <div className="mobile-nav-foot-bar">
                  {isSignedIn ? (
                    <details className="mobile-nav-style">
                      <summary className="mobile-nav-style__summary">
                        Style · {uiColorMode === 1 ? 'Mono' : uiColorMode === 2 ? 'Neon' : 'Rainbow'} · {FX_INTENSITY_TIERS.find((t) => t.id === drawerIntensity)?.label || 'Custom'}
                      </summary>
                      <div className="mobile-nav-style__body errl-settings-compact errl-settings-compact--drawer">
                        <div className="errl-settings-group">
                          <h4 className="errl-settings-label">Color theme</h4>
                          <ThemeSwatches
                            value={uiColorMode}
                            ariaLabel="Site color style"
                            onSelect={(mode) => handleDrawerColorMode(mode, uiBorderColor || '#34e1ff')}
                          />
                          {uiColorMode === 2 ? (
                            <div className="errl-neon-picker">
                              <input
                                type="color"
                                className="errl-neon-picker__color"
                                value={uiBorderColor || '#34e1ff'}
                                aria-label="Custom neon accent color"
                                onChange={(e) => handleDrawerColorMode(2, e.target.value)}
                              />
                            </div>
                          ) : null}
                        </div>
                        <div className="errl-settings-group">
                          <h4 className="errl-settings-label">FX Intensity</h4>
                          <FxTierPicker
                            tiers={FX_INTENSITY_TIERS}
                            activeId={drawerIntensity === 'custom' ? null : drawerIntensity}
                            ariaLabel="Visual FX intensity"
                            onSelect={(tier) => {
                              applyIntensityTier(tier.id);
                              setDrawerIntensity(tier.id);
                            }}
                          />
                          <ToggleChip
                            dataToggle="invert"
                            title="Invert colors"
                            on={uiInvertColors}
                            onToggle={handleDrawerInvert}
                            icon="◐"
                          />
                        </div>
                        <div className="mobile-nav-style__links">
                          <a href="https://errl.wtf/fx/hue-examples.html" className="mobile-nav-style__lab-link">
                            Open Theme Lab ↗
                          </a>
                          <Link
                            href="/account?tab=settings"
                            prefetch={false}
                            className="mobile-nav-style__lab-link"
                            onClick={() => closeMobileDrawer()}
                          >
                            All FX Settings
                          </Link>
                        </div>
                      </div>
                    </details>
                  ) : (
                    <span className="mobile-nav-guest-foot-note">Browse public rooms or sign in</span>
                  )}
                  <Link
                    href="/devlog"
                    prefetch={false}
                    className="mobile-nav-changelog-btn"
                    onClick={() => closeMobileDrawer()}
                  >
                    Changelog
                  </Link>
                </div>
              </div>
            </nav>
          </div>
        </dialog>
    </>
  );
}
