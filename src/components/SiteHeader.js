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
import { roleColorVar, roleDisplayLabel } from '../lib/roles';
import {
  BORDER_FX_EVENT,
  FORUM_BORDER_FX_KEY,
} from './ForumBorderFxHost';
import { STYLE_PREVIEW_EVENT, clearStylePreview, getStylePreview } from '../lib/stylePreviewBus';
import { BORDER_FX_LABELS } from './ForumStyleControls';
import ForumBrowsePulse from './ForumBrowsePulse';
import StylePopout from './StylePopout';
import MarqueeText from './MarqueeText';
import { OPEN_CHANGELOG_EVENT } from './ChangelogModal';
import { OPEN_SPOT_A_BUG_EVENT } from './SpotABugTool';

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
  } = useUiPrefs();
  const strings = getForumStrings({ useLore: loreEnabled });
  const navDisabled = !isSignedIn;

  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);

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
  const [drawerBorderFx, setDrawerBorderFx] = useState('off');
  const [previewColorMode, setPreviewColorMode] = useState(null);
  const [mobileStyleOpen, setMobileStyleOpen] = useState(false);
  const [mobileInlineStyleOpen, setMobileInlineStyleOpen] = useState(false);
  const [stylePopoutTab, setStylePopoutTab] = useState('basic');
  const drawerPreviewRef = useRef(false);
  const [quickStyleDirty, setQuickStyleDirty] = useState(false);
  const quickStyleDirtyRef = useRef(false);
  quickStyleDirtyRef.current = quickStyleDirty;

  const handleQuickDirtyChange = useCallback((info) => {
    setQuickStyleDirty(Boolean(info?.dirty));
  }, []);

  const mobileDrawerRef = useRef(null);
  const mobileScrollerRef = useRef(null);
  const mobileSheetRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const mobileStudioRef = useRef(null);
  const mobileStylePanelRef = useRef(null);
  const closeFallbackTimerRef = useRef(0);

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
    const syncBorderFx = () => {
      const preview = getStylePreview();
      setPreviewColorMode(
        preview && preview.uiColorMode !== undefined ? preview.uiColorMode : null
      );
      if (preview?.borderFxMode) {
        setDrawerBorderFx(preview.borderFxMode);
        return;
      }
      try {
        setDrawerBorderFx(window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'off');
      } catch {
        setDrawerBorderFx('off');
      }
    };
    syncBorderFx();
    window.addEventListener('errl:fx-changed', syncBorderFx);
    window.addEventListener(BORDER_FX_EVENT, syncBorderFx);
    window.addEventListener(STYLE_PREVIEW_EVENT, syncBorderFx);
    window.addEventListener('storage', syncBorderFx);
    return () => {
      window.removeEventListener('errl:fx-changed', syncBorderFx);
      window.removeEventListener(BORDER_FX_EVENT, syncBorderFx);
      window.removeEventListener(STYLE_PREVIEW_EVENT, syncBorderFx);
      window.removeEventListener('storage', syncBorderFx);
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
    setMobileStyleOpen(false);
    setQuickStyleDirty(false);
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

  const collapseDrawerFolds = useCallback(() => {
    const body = mobileSheetRef.current?.querySelector('.mobile-nav-drawer__body');
    if (!body) return;
    body.querySelectorAll('details.mobile-nav-fold[open]').forEach((d) => {
      d.setAttribute('data-restore-open', '1');
      d.open = false;
    });
  }, []);

  const restoreDrawerFolds = useCallback(() => {
    const body = mobileSheetRef.current?.querySelector('.mobile-nav-drawer__body');
    if (!body) return;
    body.querySelectorAll('details.mobile-nav-fold[data-restore-open="1"]').forEach((d) => {
      d.removeAttribute('data-restore-open');
      d.open = true;
    });
  }, []);

  const finishMobileDrawerClose = useCallback(() => {
    if (closeFallbackTimerRef.current) {
      window.clearTimeout(closeFallbackTimerRef.current);
      closeFallbackTimerRef.current = 0;
    }
    const drawer = mobileDrawerRef.current;
    drawerPreviewRef.current = false;
    drawer?.classList.remove('is-preview-open');
    restoreDrawerFolds();
    if (drawer?.open) {
      try { drawer.close(); } catch (_) {}
    }
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setMobileStudioOpen(false);
    setMobileInlineStyleOpen(false);
  }, [restoreDrawerFolds]);

  useEffect(() => {
    const onOpenPreview = () => {
      const drawer = mobileDrawerRef.current;
      const scroller = mobileScrollerRef.current;
      if (!drawer || drawer.open) return;
      drawerPreviewRef.current = true;
      drawer.classList.add('is-preview-open');
      try { drawer.show(); } catch (_) { drawer.setAttribute('open', ''); }
      setMobileMenuOpen(true);
      if (scroller) scroller.scrollTo({ left: 0, behavior: 'instant' });
    };
    const onClosePreview = () => {
      if (!drawerPreviewRef.current) return;
      finishMobileDrawerClose();
    };
    window.addEventListener('errl:open-browse-drawer-preview', onOpenPreview);
    window.addEventListener('errl:close-browse-drawer-preview', onClosePreview);
    return () => {
      window.removeEventListener('errl:open-browse-drawer-preview', onOpenPreview);
      window.removeEventListener('errl:close-browse-drawer-preview', onClosePreview);
    };
  }, [finishMobileDrawerClose]);

  const openMobileDrawer = useCallback(async () => {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer || !scroller) return;
    if (closeFallbackTimerRef.current) {
      window.clearTimeout(closeFallbackTimerRef.current);
      closeFallbackTimerRef.current = 0;
    }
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
    if (closeFallbackTimerRef.current) {
      window.clearTimeout(closeFallbackTimerRef.current);
      closeFallbackTimerRef.current = 0;
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!scroller || reduced) {
      finishMobileDrawerClose();
      return;
    }
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    closeFallbackTimerRef.current = window.setTimeout(() => {
      closeFallbackTimerRef.current = 0;
      if (mobileDrawerRef.current?.open) {
        finishMobileDrawerClose();
      }
    }, 260);
  }, [finishMobileDrawerClose]);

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
          finishMobileDrawerClose();
        } else if (entry.intersectionRatio >= 0.99) {
          if (closeFallbackTimerRef.current) {
            window.clearTimeout(closeFallbackTimerRef.current);
            closeFallbackTimerRef.current = 0;
          }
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
      if (closeFallbackTimerRef.current) {
        window.clearTimeout(closeFallbackTimerRef.current);
        closeFallbackTimerRef.current = 0;
      }
    };
  }, [isSignedIn, finishMobileDrawerClose]);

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
    () => ({
      label: roleDisplayLabel(user?.role),
      color: roleColorVar(user?.role),
    }),
    [user?.role],
  );

  const userMoodAccent = useMemo(
    () => getMoodAccentColor(user?.profile_mood_text || ''),
    [user?.profile_mood_text],
  );

  const styleSummaryLabel = useMemo(() => {
    const activeColorMode = previewColorMode !== null ? previewColorMode : uiColorMode;
    const modeLabel = activeColorMode === 1 ? 'Mono' : activeColorMode === 2 ? 'Neon' : 'Rainbow';
    const borderLabel = BORDER_FX_LABELS[drawerBorderFx] || 'Border Off';
    return `${modeLabel} · ${borderLabel}`;
  }, [previewColorMode, uiColorMode, drawerBorderFx]);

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
                            width={34}
                            height={34}
                            style={{ width: '100%', height: '100%' }}
                            className="header-user-mini__avatar"
                          />
                        ) : (
                          <ErrlFaceSvg size={30} />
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
                            <span aria-hidden="true" className="header-user-mini__mood-emoji">{user.profile_mood_emoji || '✨'}</span>
                            <MarqueeText
                              mode="auto"
                              className="header-user-mini__marquee"
                              title={user.profile_mood_text || undefined}
                            >
                              {user.profile_mood_text}
                            </MarqueeText>
                          </span>
                        ) : null}
                        {user.profile_headline ? (
                          <span className="header-user-mini__status" title={user.profile_headline}>
                            <MarqueeText
                              mode="auto"
                              className="header-user-mini__marquee"
                              title={user.profile_headline}
                            >
                              {user.profile_headline}
                            </MarqueeText>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <ul className="header-user-mini__list" aria-label="Account navigation">
                      <li>
                        <Link
                          href={`/profile/${encodeURIComponent(user.username)}`}
                          prefetch={false}
                          className="header-user-mini__row"
                          onClick={closeUserMiniMenu}
                        >
                          <span>View Profile</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/messages"
                          prefetch={false}
                          className="header-user-mini__row"
                          onClick={closeUserMiniMenu}
                        >
                          <span>Messages</span>
                          {dmUnreadCount > 0 ? (
                            <span className="header-user-mini__badge" aria-label={`${dmUnreadCount} unread`}>
                              {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/account?tab=profile"
                          prefetch={false}
                          className="header-user-mini__row"
                          onClick={closeUserMiniMenu}
                        >
                          <span>Edit Profile</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/account?tab=profile&subtab=avatar"
                          prefetch={false}
                          className="header-user-mini__row"
                          onClick={closeUserMiniMenu}
                        >
                          <span>Edit Avatar</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href="/account?tab=account"
                          prefetch={false}
                          className="header-user-mini__row"
                          onClick={closeUserMiniMenu}
                        >
                          <span>Settings</span>
                        </Link>
                      </li>
                    </ul>

                    {isAdmin ? (
                      <div className="header-user-mini__admin">
                        <details className="header-user-mini__admin-details">
                          <summary className="header-user-mini__row header-user-mini__admin-trigger">
                            <span>Admin &amp; Vault</span>
                            <svg
                              className="header-user-mini__chevron"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <polyline points="6 9 12 15 18 9" />
                            </svg>
                          </summary>
                          <ul className="header-user-mini__sublist" aria-label="Admin and Vault options">
                            <li>
                              <Link
                                href="/admin"
                                prefetch={false}
                                className="header-user-mini__subrow"
                                onClick={closeUserMiniMenu}
                              >
                                <span>Admin Panel</span>
                              </Link>
                            </li>
                            <li>
                              <Link
                                href="/admin/moderation"
                                prefetch={false}
                                className="header-user-mini__subrow"
                                onClick={closeUserMiniMenu}
                              >
                                <span>Mod Queue</span>
                              </Link>
                            </li>
                            <li>
                              <a
                                href="https://errl.wtf/assets/"
                                className="header-user-mini__subrow"
                                onClick={closeUserMiniMenu}
                              >
                                <span>Element Vault</span>
                                <span className="header-user-mini__row-meta" aria-hidden="true">↗</span>
                              </a>
                            </li>
                          </ul>
                        </details>
                      </div>
                    ) : user?.role === 'drip_nomad' ? (
                      <div className="header-user-mini__admin">
                        <a
                          href="https://errl.wtf/assets/"
                          className="header-user-mini__row header-user-mini__admin-trigger"
                          onClick={closeUserMiniMenu}
                        >
                          <span>Element Vault</span>
                          <span className="header-user-mini__row-meta" aria-hidden="true">↗</span>
                        </a>
                      </div>
                    ) : null}

                    <div className="header-user-mini__foot">
                      <button
                        type="button"
                        className="header-user-mini__foot-link"
                        onClick={() => {
                          closeUserMiniMenu();
                          window.dispatchEvent(new Event(OPEN_CHANGELOG_EVENT));
                        }}
                      >
                        Changelog
                      </button>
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
            const target = event.target;
            if (target instanceof Node && !target.isConnected) return;
            if (
              mobileSheetRef.current &&
              !mobileSheetRef.current.contains(target) &&
              !target?.closest?.('.user-popover')
            ) {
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
                          href="/account?tab=profile"
                          prefetch={false}
                          className="mobile-nav-mini__chip"
                          onClick={() => closeMobileDrawer()}
                        >
                          Profile
                        </Link>
                        <Link
                          href={`/profile/${encodeURIComponent(user.username)}`}
                          prefetch={false}
                          className="mobile-nav-mini__chip"
                          onClick={() => closeMobileDrawer()}
                        >
                          View Profile
                        </Link>
                        <Link
                          href="/account?tab=account"
                          prefetch={false}
                          className="mobile-nav-mini__chip"
                          onClick={() => closeMobileDrawer()}
                        >
                          Settings
                        </Link>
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
                        <a href="https://errl.wtf/" className="mobile-nav-card mobile-nav-card--home">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">Home</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">Cosmic landing &amp; Phone</span>
                        </a>
                        <a href="https://errl.wtf/gallery/" className="mobile-nav-card mobile-nav-card--gallery">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">Gallery</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">315 works · 8 collections</span>
                        </a>
                        <button
                          type="button"
                          className={`mobile-nav-card mobile-nav-card--studio mobile-nav-card--expand ${mobileStudioOpen ? 'is-open' : ''}`}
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
                        <a href="https://errl.wtf/about/" className="mobile-nav-card mobile-nav-card--about">
                          <span className="mobile-nav-card__row">
                            <span className="mobile-nav-card__title">About</span>
                            <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                          </span>
                          <span className="mobile-nav-card__desc">Errl lore &amp; continuum</span>
                        </a>
                      </div>
                      {mobileStudioOpen ? (
                        <div className="mobile-nav-studio-inline" ref={mobileStudioRef}>
                          <a href="https://errl.wtf/studio/" className="mobile-nav-pill-link mobile-nav-room-pill">Studio Hub ↗</a>
                          <a href="https://errl.wtf/errl-designer/" className="mobile-nav-pill-link mobile-nav-room-pill">Errl Designer ↗</a>
                          <a href="https://errl.wtf/studio/bubble-blitz/" className="mobile-nav-pill-link mobile-nav-room-pill">Bubble Blitz ↗</a>
                          <a href="https://errl.wtf/studio/limewire-simulator/" className="mobile-nav-pill-link mobile-nav-room-pill">LimeWire ↗</a>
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
                      className={`mobile-nav-pill-link mobile-nav-pill-link--forum-home ${isActivePath(pathname, '/') ? 'is-active' : ''}`}
                      onClick={() => closeMobileDrawer()}
                    >
                      Forum Home
                    </Link>
                    {isSignedIn ? (
                      <Link
                        href="/feed"
                        prefetch={false}
                        className={`mobile-nav-pill-link mobile-nav-pill-link--forum-feed ${isActivePath(pathname, '/feed') ? 'is-active' : ''}`}
                        onClick={() => closeMobileDrawer()}
                      >
                        Forum Feed
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="mobile-nav-pill-link mobile-nav-pill-link--forum-feed"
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
                    className="mobile-nav-fold mobile-nav-fold--rooms"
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
                      {activeLibraryLinks.map((item, idx) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={false}
                          data-accent-idx={idx % 5}
                          className={`mobile-nav-pill-link mobile-nav-room-pill ${isActivePath(pathname, item.href) ? 'is-active' : ''}`}
                          onClick={() => closeMobileDrawer()}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </details>

                  <ForumBrowsePulse
                    pulse={drawerPulse}
                    onNavigate={closeMobileDrawer}
                    onFoldToggle={scrollFoldIntoView}
                  />

                  {isSignedIn ? (
                    <details
                      className="mobile-nav-fold mobile-nav-fold--account"
                      onToggle={(e) => {
                        if (e.currentTarget.open) scrollFoldIntoView(e.currentTarget);
                      }}
                    >
                      <summary className="mobile-nav-fold__summary">
                        <span className="mobile-nav-fold__label">Settings &amp; Messages</span>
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
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=account'); }}>
                          Account
                        </button>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=profile'); }}>
                          Edit Profile
                        </button>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=profile&subtab=avatar'); }}>
                          Edit Avatar
                        </button>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=ui'); }}>
                          Themes &amp; UI
                        </button>
                        <button type="button" className="mobile-nav-pill-link" onClick={() => { closeMobileDrawer(); router.push('/account?tab=settings'); }}>
                          Preferences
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

                {isSignedIn && (isAdmin || user?.role === 'drip_nomad') ? (
                  <section className="mobile-nav-group mobile-nav-group--vault">
                    <h3 className="mobile-nav-group__title">Admin &amp; Nomads</h3>
                    <a href="https://errl.wtf/assets/" className="mobile-nav-pill-link mobile-nav-pill-link--vault">
                      <span>Element Vault</span>
                      <span className="mobile-nav-card__ext" aria-hidden="true">↗</span>
                    </a>
                  </section>
                ) : null}
              </div>

              <div className={`mobile-nav-drawer__foot${mobileInlineStyleOpen ? ' is-inline-style-open' : ''}`}>
                <StylePopout
                  isOpen={mobileInlineStyleOpen}
                  inlineOnly={true}
                  user={user}
                  onMinimize={() => {
                    restoreDrawerFolds();
                    setMobileInlineStyleOpen(false);
                  }}
                  onPopOut={(nextTab) => {
                    restoreDrawerFolds();
                    setMobileInlineStyleOpen(false);
                    if (!drawerPreviewRef.current) closeMobileDrawer();
                    setStylePopoutTab(nextTab === 'advanced' ? 'advanced' : 'basic');
                    setMobileStyleOpen(true);
                  }}
                />
                <div className="mobile-nav-foot-bar">
                  <div className="mobile-nav-foot-bar__row">
                    <button
                      type="button"
                      className={`mobile-nav-style__summary${mobileInlineStyleOpen || mobileStyleOpen ? ' is-open' : ''}`}
                      aria-expanded={mobileInlineStyleOpen ? 'true' : 'false'}
                      aria-controls="mobile-nav-inline-style"
                      title={`Style · ${styleSummaryLabel}`}
                      onClick={() => {
                        setMobileInlineStyleOpen((p) => {
                          const next = !p;
                          if (next) collapseDrawerFolds();
                          else restoreDrawerFolds();
                          return next;
                        });
                      }}
                    >
                      Style
                      {(quickStyleDirty || drawerBorderFx !== 'off') ? (
                        <span className="mobile-nav-style__dot" aria-hidden="true" />
                      ) : null}
                    </button>
                    <div className="mobile-nav-foot-bar__actions">
                      <button
                        type="button"
                        className="mobile-nav-bug-btn"
                        aria-label="Spot a Bug"
                        title="Spot a Bug (Alt+Shift+B)"
                        onClick={() => {
                          closeMobileDrawer();
                          window.dispatchEvent(new Event(OPEN_SPOT_A_BUG_EVENT));
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M9 6.5a3 3 0 0 1 6 0" />
                          <path d="M12 10v10" />
                          <path d="M8 10h8a2 2 0 0 1 2 2v3a6 6 0 0 1-12 0v-3a2 2 0 0 1 2-2Z" />
                          <path d="M9 3.5 10.5 5" />
                          <path d="M15 3.5 13.5 5" />
                          <path d="M4 13h2" />
                          <path d="M18 13h2" />
                          <path d="M4.5 9.5 6.5 11" />
                          <path d="M19.5 9.5 17.5 11" />
                          <path d="M4.5 17.5 6.5 16" />
                          <path d="M19.5 17.5 17.5 16" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="mobile-nav-changelog-btn"
                        onClick={() => {
                          closeMobileDrawer();
                          window.dispatchEvent(new Event(OPEN_CHANGELOG_EVENT));
                        }}
                      >
                        Changelog
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </nav>
          </div>
        </dialog>

      {!mobileMenuOpen && !mobileStyleOpen ? (
        <button
          type="button"
          className="errl-floating-style-fab"
          aria-label="Open Style controls"
          title="Style"
          onClick={() => {
            setStylePopoutTab('basic');
            setMobileStyleOpen(true);
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <circle cx="9.2" cy="10" r="1.1" fill="currentColor" stroke="none" />
            <circle cx="14.2" cy="8.7" r="1.1" fill="currentColor" stroke="none" />
            <circle cx="16.2" cy="12.5" r="1.1" fill="currentColor" stroke="none" />
            <path d="M12 21a3 3 0 0 1-2.6-4.5c.7-1.2 2-1.5 3.1-1.5H15" />
          </svg>
        </button>
      ) : null}

      <StylePopout
        isOpen={mobileStyleOpen}
        initialTab={stylePopoutTab}
        onClose={() => setMobileStyleOpen(false)}
        user={user}
        onDirtyChange={handleQuickDirtyChange}
      />
    </>
  );
}
