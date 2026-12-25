'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import Username from '../../components/Username';
import { USERNAME_COLOR_PALETTE, getUsernameColorIndex } from '../../lib/usernameColor';
import AccountSettings from './AccountSettings';
import ClaimUsernameForm from '../../components/ClaimUsernameForm';
import AvatarCustomizer from '../../components/AvatarCustomizer';
import { formatDateTime, formatDate } from '../../lib/dates';
import { getAvatarUrl } from '../../lib/media';
import AvatarImage from '../../components/AvatarImage';
import { getMoodChipStyle, MOOD_OPTIONS } from '../../lib/moodThemes';
import { getSongProviderMeta } from '../../lib/songProviders';
import { detectProviderFromUrl } from '../../lib/embeds';
import ErrlTabSwitcher from '../../components/ErrlTabSwitcher';
import CreatePostModal from '../../components/CreatePostModal';
import { useUiPrefs } from '../../components/UiPrefsProvider';
import { AvatarFramePicker } from '../../components/CompactFxControls';
import { clearStylePreview, setStylePreview } from '../../lib/stylePreviewBus';
import { contentTypeLabel, contentTypeViewPath, postTypeLabel, postTypePath } from '../../lib/contentTypes';

function getRarityColor(value) {
  if (value === 0) return 'var(--muted)';
  if (value < 10) return 'var(--accent)';
  if (value < 100) return '#00f5a0';
  if (value < 1000) return '#5b8def';
  return '#b794f6';
}

const getProfileSongProviderLabel = (value) => {
  if (!value) return '';
  return getSongProviderMeta(value).label;
};

const getSongDescriptor = (sourceUrl) => {
  if (!sourceUrl) return '';
  try {
    const parsed = new URL(sourceUrl);
    if (parsed.searchParams.has('list')) {
      return `playlist • ${parsed.searchParams.get('list')}`;
    }
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length) {
      return segments[segments.length - 1];
    }
    return parsed.host;
  } catch {
    return sourceUrl;
  }
};

const EDIT_PROFILE_SUB_TABS = [
  { id: 'username', label: 'Username' },
  { id: 'avatar', label: 'Avatar' },
  { id: 'activity', label: 'Activity' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'guestbook', label: 'Notes' },
  { id: 'mood', label: 'Mood & Song' },
  { id: 'socials', label: 'Socials' },
  { id: 'stats', label: 'Stats' },
];

const TAB_COLOR_SEQUENCE = [
  '#34E1FF',
  '#FF34F5',
  '#FFFF00',
  '#00FF41',
  '#FF6B00',
  '#B026FF',
  '#00D9FF',
  '#CCFF00'
];

export default function AccountTabsClient({ activeTab, user, stats: initialStats, profileSubTab, autoEdit = false }) {
  const router = useRouter();
  const {
    avatarFrameMode,
    setAvatarFrameMode,
    avatarFrameColor,
    setAvatarFrameColor,
    refresh: refreshUiPrefs,
  } = useUiPrefs();
  const [stats, setStats] = useState(initialStats);
  const [profileShowRole, setProfileShowRole] = useState(initialStats?.profileShowRole ?? true);
  const [profileSongProviderGlow, setProfileSongProviderGlow] = useState(initialStats?.profileSongProviderGlow ?? true);
  const [isEditingUsername, setIsEditingUsername] = useState(Boolean(autoEdit && profileSubTab === 'username'));
  const [isEditingSocials, setIsEditingSocials] = useState(Boolean(autoEdit && profileSubTab === 'socials'));
  const isEditingSocialsRef = useRef(isEditingSocials);
  useEffect(() => {
    isEditingSocialsRef.current = isEditingSocials;
  }, [isEditingSocials]);
  const [isEditingAvatar, setIsEditingAvatar] = useState(Boolean(autoEdit && profileSubTab === 'avatar'));
  const [newUsername, setNewUsername] = useState(user?.username || '');
  const [usernameStatus, setUsernameStatus] = useState({ type: 'idle', message: null });
  const [selectedColorIndex, setSelectedColorIndex] = useState(user?.preferred_username_color_index ?? null);
  const [colorStatus, setColorStatus] = useState({ type: 'idle', message: null });
  const ALL_SOCIAL_PLATFORMS = ['github', 'youtube', 'soundcloud', 'discord', 'chatgpt'];
  const buildInitialSocialRows = (rawLinks) => {
    const saved = Array.isArray(rawLinks)
      ? rawLinks
          .filter((link) => typeof link === 'object' && link && link.platform && link.url)
          .map((link) => ({
            platform: link.platform,
            url: link.url,
            featured: Boolean(link.featured),
          }))
      : [];
    return saved.length > 0 ? saved : [{ platform: 'github', url: '', featured: false }];
  };
  const [socialLinks, setSocialLinks] = useState(() => buildInitialSocialRows(initialStats?.profileLinks));
  const FEATURED_SOCIALS_MAX = 5;
  const [openDropdowns, setOpenDropdowns] = useState({});
  const [isEditingExtras, setIsEditingExtras] = useState(Boolean(autoEdit && profileSubTab === 'mood'));
  const [profileMoodText, setProfileMoodText] = useState(initialStats?.profileMoodText ?? '');
  const [profileMoodEmoji, setProfileMoodEmoji] = useState(initialStats?.profileMoodEmoji ?? '');
  const [profileHeadline, setProfileHeadline] = useState(initialStats?.profileHeadline ?? '');
  const [profileSongUrl, setProfileSongUrl] = useState(initialStats?.profileSongUrl ?? '');
  const [profileSongProvider, setProfileSongProvider] = useState(initialStats?.profileSongProvider ?? '');
  const [profileSongAutoplay, setProfileSongAutoplay] = useState(Boolean(initialStats?.profileSongAutoplayEnabled));
  const profileSongProviderLabelText = getProfileSongProviderLabel(profileSongProvider);
  const [profileCoverMode, setProfileCoverMode] = useState(initialStats?.profileCoverMode ?? 'cover');
  const [coverModeSaving, setCoverModeSaving] = useState(false);
  const [coverFeedbackMessage, setCoverFeedbackMessage] = useState(null);
  const [coverFeedbackType, setCoverFeedbackType] = useState('idle');
  const [extrasStatus, setExtrasStatus] = useState({ type: 'idle', message: null });
  const [avatarHasChanges, setAvatarHasChanges] = useState(false);
  const [avatarFrameDraft, setAvatarFrameDraft] = useState(() => avatarFrameMode || 'glow');
  const [avatarFrameColorDraft, setAvatarFrameColorDraft] = useState(() => avatarFrameColor || null);
  const [avatarFrameNotice, setAvatarFrameNotice] = useState(null);
  const avatarFrameNoticeTimerRef = useRef(null);
  const avatarFrameDirty =
    avatarFrameDraft !== (avatarFrameMode || 'glow') ||
    (avatarFrameColorDraft || null) !== (avatarFrameColor || null);
  const avatarFrameDirtyRef = useRef(avatarFrameDirty);
  avatarFrameDirtyRef.current = avatarFrameDirty;
  const avatarFrameDraftRef = useRef(avatarFrameDraft);
  avatarFrameDraftRef.current = avatarFrameDraft;
  const avatarFrameColorDraftRef = useRef(avatarFrameColorDraft);
  avatarFrameColorDraftRef.current = avatarFrameColorDraft;

  const avatarSaveRef = useRef(null);
  const avatarLeaveDialogRef = useRef(null);
  const avatarBypassUnloadRef = useRef(false);
  const [avatarPendingExit, setAvatarPendingExit] = useState(null);
  const [avatarLeaveBusy, setAvatarLeaveBusy] = useState(false);
  const [avatarLeaveError, setAvatarLeaveError] = useState(null);

  const [editProfileSubTab, setEditProfileSubTab] = useState(profileSubTab || 'activity');
  const avatarEditorDirty = Boolean(isEditingAvatar && avatarHasChanges);
  const hasAvatarUnsaved = avatarEditorDirty || avatarFrameDirty;
  const isOnAvatarTab = activeTab === 'profile' && editProfileSubTab === 'avatar';

  useEffect(() => {
    if (!avatarFrameDirtyRef.current) {
      setAvatarFrameDraft(avatarFrameMode || 'glow');
      setAvatarFrameColorDraft(avatarFrameColor || null);
    }
  }, [avatarFrameMode, avatarFrameColor]);

  useEffect(() => () => {
    if (avatarFrameNoticeTimerRef.current) {
      window.clearTimeout(avatarFrameNoticeTimerRef.current);
    }
    clearStylePreview(['avatarFrameMode', 'avatarFrameColor']);
  }, []);

  const showAvatarFrameNotice = (message) => {
    if (avatarFrameNoticeTimerRef.current) {
      window.clearTimeout(avatarFrameNoticeTimerRef.current);
    }
    setAvatarFrameNotice(message);
    if (message) {
      avatarFrameNoticeTimerRef.current = window.setTimeout(() => {
        setAvatarFrameNotice(null);
      }, 2000);
    }
  };

  const handleSelectAvatarFrame = (nextMode) => {
    setAvatarFrameDraft(nextMode);
    setAvatarFrameNotice(null);
    setStylePreview({ avatarFrameMode: nextMode });
  };

  const handleSelectAvatarFrameColor = (nextColor) => {
    const normalized = typeof nextColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(nextColor.trim())
      ? nextColor.trim().toLowerCase()
      : null;
    setAvatarFrameColorDraft(normalized);
    setAvatarFrameNotice(null);
    setStylePreview({ avatarFrameColor: normalized });
  };

  const handleSaveAvatarFrame = () => {
    setAvatarFrameMode(avatarFrameDraft);
    setAvatarFrameColor(avatarFrameColorDraft);
    clearStylePreview(['avatarFrameMode', 'avatarFrameColor']);
    showAvatarFrameNotice('Avatar border saved.');
  };

  const handleDiscardAvatarFrame = () => {
    setAvatarFrameDraft(avatarFrameMode || 'glow');
    setAvatarFrameColorDraft(avatarFrameColor || null);
    clearStylePreview(['avatarFrameMode', 'avatarFrameColor']);
    setAvatarFrameNotice(null);
  };

  const avatarInitialState = useMemo(() => {
    if (!user?.avatar_state) return null;
    try {
      return JSON.parse(user.avatar_state);
    } catch (error) {
      console.warn('Failed to parse avatar_state', error);
      return null;
    }
  }, [user?.avatar_state]);
  const accountSettingsGuardRef = useRef(null);

  const handleTabChange = (tab) => {
    if (
      activeTab === 'account' &&
      tab !== 'account' &&
      accountSettingsGuardRef.current?.hasUnsaved?.()
    ) {
      accountSettingsGuardRef.current.confirmLeave(() => {
        router.push(`/account?tab=${tab}`, { scroll: false });
      });
      return;
    }
    if (
      activeTab === 'profile' &&
      tab !== 'profile' &&
      editProfileSubTab === 'avatar' &&
      hasAvatarUnsaved
    ) {
      setAvatarLeaveError(null);
      setAvatarPendingExit({ kind: 'tab', tab });
      return;
    }
    router.push(`/account?tab=${tab}`, { scroll: false });
  };

  useEffect(() => {
    if (!isOnAvatarTab || !hasAvatarUnsaved) return undefined;
    const onBeforeUnload = (e) => {
      if (avatarBypassUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isOnAvatarTab, hasAvatarUnsaved]);

  useEffect(() => {
    if (!isOnAvatarTab || !hasAvatarUnsaved) return undefined;
    const onClickCapture = (e) => {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
        return;
      }
      let targetUrl;
      try {
        targetUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return;
      if (
        targetUrl.origin === window.location.origin &&
        targetUrl.pathname === window.location.pathname &&
        targetUrl.search === window.location.search
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setAvatarLeaveError(null);
      setAvatarPendingExit({
        kind: 'link',
        href: targetUrl.href,
        isSameOrigin: targetUrl.origin === window.location.origin,
        relativeHref: `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`,
      });
    };
    document.addEventListener('click', onClickCapture, true);
    return () => document.removeEventListener('click', onClickCapture, true);
  }, [isOnAvatarTab, hasAvatarUnsaved]);

  useEffect(() => {
    const dialog = avatarLeaveDialogRef.current;
    if (!dialog) return;
    if (avatarPendingExit) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      try {
        dialog.close();
      } catch {
        dialog.removeAttribute('open');
      }
    }
  }, [avatarPendingExit]);

  const executeAvatarPendingExit = (exitTarget) => {
    if (!exitTarget) return;
    avatarBypassUnloadRef.current = true;
    setAvatarPendingExit(null);
    if (exitTarget.kind === 'closeEditor') {
      setAvatarHasChanges(false);
      setIsEditingAvatar(false);
    } else if (exitTarget.kind === 'subtab') {
      setAvatarHasChanges(false);
      setIsEditingAvatar(false);
      setEditProfileSubTab(exitTarget.tabId);
    } else if (exitTarget.kind === 'tab') {
      setAvatarHasChanges(false);
      setIsEditingAvatar(false);
      router.push(`/account?tab=${exitTarget.tab}`, { scroll: false });
    } else if (exitTarget.kind === 'link') {
      setAvatarHasChanges(false);
      setIsEditingAvatar(false);
      if (exitTarget.isSameOrigin) {
        router.push(exitTarget.relativeHref);
      } else {
        window.location.href = exitTarget.href;
      }
    }
    window.setTimeout(() => {
      avatarBypassUnloadRef.current = false;
    }, 800);
  };

  const handleAvatarStay = () => {
    setAvatarLeaveError(null);
    setAvatarPendingExit(null);
  };

  const handleAvatarDiscardAndLeave = () => {
    const target = avatarPendingExit;
    if (target?.kind !== 'closeEditor' && avatarFrameDirtyRef.current) {
      handleDiscardAvatarFrame();
    }
    executeAvatarPendingExit(target);
  };

  const handleAvatarSaveAndLeave = async () => {
    const target = avatarPendingExit;
    setAvatarLeaveBusy(true);
    setAvatarLeaveError(null);
    try {
      if (target?.kind !== 'closeEditor' && avatarFrameDirtyRef.current) {
        setAvatarFrameMode(avatarFrameDraftRef.current);
        setAvatarFrameColor(avatarFrameColorDraftRef.current);
        clearStylePreview(['avatarFrameMode', 'avatarFrameColor']);
        showAvatarFrameNotice('Avatar border saved.');
      }
      if (avatarEditorDirty && avatarSaveRef.current) {
        const res = await avatarSaveRef.current();
        if (res && res.ok === false) {
          setAvatarLeaveError(res.error || 'Could not save avatar. Please try again.');
          return;
        }
      }
      executeAvatarPendingExit(target);
    } finally {
      setAvatarLeaveBusy(false);
    }
  };

  const accountMoodDescriptor = stats
    ? (stats.profileMoodText?.trim() || stats.profileMoodEmoji?.trim() || '')
    : '';
  const accountMoodChipStyle = getMoodChipStyle(accountMoodDescriptor);
  const statsSongProviderLabel = stats ? getProfileSongProviderLabel(stats.profileSongProvider) : '';

  useEffect(() => {
    setProfileShowRole(stats?.profileShowRole ?? true);
  }, [stats?.profileShowRole]);

  useEffect(() => {
    setProfileSongProviderGlow(stats?.profileSongProviderGlow ?? true);
  }, [stats?.profileSongProviderGlow]);

  // Refresh stats when tab becomes active or on focus
  useEffect(() => {
    if (activeTab === 'profile' && user) {
      const fetchGallery = async () => {
        try {
          const res = await fetch('/api/account/gallery');
          if (res.ok) {
            const data = await res.json();
            if (data.entries) setGalleryEntries(data.entries);
          }
        } catch (_) {
          setGalleryEntries([]);
        }
      };

      fetchGallery();
      let lastStatsRefreshAt = 0;
      const refreshStats = async () => {
        if (typeof document !== 'undefined' && document.hidden) return;
        lastStatsRefreshAt = Date.now();
        try {
          const res = await fetch('/api/account/stats');
          if (res.ok) {
            const data = await res.json();
            const apiHasExtras =
              (data.profileSongUrl != null && data.profileSongUrl !== '') ||
              (data.profileMoodText != null && data.profileMoodText !== '') ||
              (data.profileHeadline != null && data.profileHeadline !== '');
            setStats((prev) => {
              if (apiHasExtras) return data;
              if (!prev) return data;
              return {
                ...data,
                profileMoodText: prev.profileMoodText ?? '',
                profileMoodEmoji: prev.profileMoodEmoji ?? '',
                profileHeadline: prev.profileHeadline ?? '',
                profileSongUrl: prev.profileSongUrl ?? '',
                profileSongProvider: prev.profileSongProvider ?? '',
                profileSongAutoplayEnabled: prev.profileSongAutoplayEnabled ?? false,
                profileCoverMode: prev.profileCoverMode ?? 'cover',
              };
            });
            if (data.profileCoverMode) {
              setProfileCoverMode(data.profileCoverMode);
            }
            // If stats didn't return mood/song, try GET profile-extras (reads DB directly) and merge
            if (!apiHasExtras) {
              try {
                const extrasRes = await fetch('/api/account/profile-extras');
                if (extrasRes.ok) {
                  const extras = await extrasRes.json();
                  const hasExtras =
                    (extras.profileSongUrl ?? '') !== '' ||
                    (extras.profileMoodText ?? '') !== '' ||
                    (extras.profileHeadline ?? '') !== '';
                  if (hasExtras) {
                    setStats((prev) => prev ? { ...prev, ...extras } : prev);
                    setProfileMoodText(extras.profileMoodText ?? '');
                    setProfileMoodEmoji(extras.profileMoodEmoji ?? '');
                    setProfileHeadline(extras.profileHeadline ?? '');
                    setProfileSongUrl(extras.profileSongUrl ?? '');
                    setProfileSongProvider(extras.profileSongProvider ?? '');
                    setProfileSongAutoplay(Boolean(extras.profileSongAutoplayEnabled));
                  }
                }
              } catch (_) {}
            }
            if (data.profileLinks && !isEditingSocialsRef.current) {
              setSocialLinks(buildInitialSocialRows(data.profileLinks));
            }
          }
        } catch (e) {
          // Silently fail - stats will just be stale
        }
      };

      // Refresh on mount
      refreshStats();

      // Refresh on window focus (throttled to at most once per 20s)
      const handleFocus = () => {
        if (Date.now() - lastStatsRefreshAt < 20000) return;
        refreshStats();
      };
      window.addEventListener('focus', handleFocus);

      // Optional: Poll every 60 seconds when tab is visible
      const interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        refreshStats();
      }, 60000);

      return () => {
        window.removeEventListener('focus', handleFocus);
        clearInterval(interval);
      };
    }
  }, [activeTab, user]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (Object.keys(openDropdowns).length > 0) {
        const isClickInside = event.target.closest('[data-dropdown-container]');
        if (!isClickInside) {
          closeAllDropdowns();
        }
      }
    };

    if (Object.keys(openDropdowns).length > 0) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [openDropdowns]);

  useEffect(() => {
    if (!isEditingAvatar) {
      return;
    }
    let active = true;
    const sendPing = (initial = false) => {
      if (!active && !initial) return;
      fetch('/api/account/avatar-edit-time', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initial })
      }).catch(() => {});
    };

    sendPing(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      sendPing(false);
    }, 60000);
    return () => {
      sendPing(false);
      active = false;
      clearInterval(interval);
    };
  }, [isEditingAvatar]);

  const handleSaveUsername = async (e) => {
    e?.preventDefault?.();
    const trimmed = (newUsername || '').trim();
    if (!/^[a-z0-9_]{3,20}$/.test(trimmed)) {
      setUsernameStatus({ type: 'error', message: 'Pick a username up to 20 characters (letters, numbers, symbols — no spaces).' });
      return;
    }
    setNewUsername(trimmed);
    setUsernameStatus({ type: 'loading', message: 'Saving...' });

    const usernameChanged = trimmed !== (user?.username || '');
    const colorChanged = selectedColorIndex !== (user?.preferred_username_color_index ?? null);
    const showRoleChanged = profileShowRole !== (stats?.profileShowRole ?? true);

    if (!usernameChanged && !colorChanged && !showRoleChanged) {
      handleCancelUsername();
      setIsEditingUsername(false);
      return;
    }

    try {
      if (usernameChanged) {
        const fd = new FormData();
        fd.append('username', trimmed);
        const res = await fetch('/api/account/username', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          setUsernameStatus({ type: 'error', message: data.error || 'Failed to update username' });
          return;
        }
      }
      if (colorChanged) {
        const fd = new FormData();
        fd.append('color_index', selectedColorIndex === null ? '' : String(selectedColorIndex));
        const res = await fetch('/api/account/username-color', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          setUsernameStatus({ type: 'error', message: data.error || 'Failed to update color' });
          return;
        }
      }
      if (showRoleChanged) {
        const res = await fetch('/api/account/profile-show-role', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile_show_role: profileShowRole }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setUsernameStatus({ type: 'error', message: data.error || 'Failed to update role visibility' });
          return;
        }
        setStats((prev) => (prev ? { ...prev, profileShowRole } : prev));
      }
      setUsernameStatus({ type: 'success', message: 'Profile updated!' });
      setIsEditingUsername(false);
      if (usernameChanged || colorChanged) {
        refreshUiPrefs?.();
      }
      setTimeout(() => {
        setUsernameStatus({ type: 'idle', message: null });
        router.refresh();
      }, 1000);
    } catch (err) {
      setUsernameStatus({ type: 'error', message: 'Network error. Please try again.' });
    }
  };

  const handleSaveSocials = async (e) => {
    e?.preventDefault?.();
    setUsernameStatus({ type: 'loading', message: 'Saving...' });

    // Check if social links changed (use current stats, not initialStats, to account for background refreshes)
    const currentLinks = stats?.profileLinks || [];
    const linksToSave = socialLinks
      .filter(link => link.url.trim())
      .map(link => ({ platform: link.platform, url: link.url.trim(), featured: Boolean(link.featured) }));
    
    // Normalize current links to same format
    const normalizedCurrentLinks = Array.isArray(currentLinks) 
      ? currentLinks
          .filter(link => typeof link === 'object' && link.platform && link.url)
          .map(link => ({ platform: link.platform, url: link.url.trim(), featured: Boolean(link.featured) }))
      : [];
    
    const linksChanged = JSON.stringify(linksToSave.sort((a, b) => a.platform.localeCompare(b.platform))) !== 
                         JSON.stringify(normalizedCurrentLinks.sort((a, b) => a.platform.localeCompare(b.platform)));

    if (!linksChanged) {
      handleCancelSocials();
      return;
    }

    try {
      const fd = new FormData();
      fd.append('links', JSON.stringify(linksToSave));
      const res = await fetch('/api/account/social-links', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUsernameStatus({ type: 'error', message: data.error || 'Failed to update social links' });
        return;
      }
      setUsernameStatus({ type: 'success', message: 'Social links updated!' });
      setIsEditingSocials(false);
      setTimeout(() => {
        setUsernameStatus({ type: 'idle', message: null });
        router.refresh();
      }, 1000);
    } catch (err) {
      setUsernameStatus({ type: 'error', message: 'Network error. Please try again.' });
    }
  };

  const handleAvatarSave = async (svgPayload, avatarState) => {
    const payload = typeof svgPayload === 'string'
      ? { svg: svgPayload, encoding: undefined }
      : svgPayload;
    try {
      const res = await fetch('/api/account/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          svg: payload.svg,
          state: avatarState,
          encoding: payload.encoding
        })
      });
      if (res.ok) {
        if (avatarFrameDirtyRef.current) {
          setAvatarFrameMode(avatarFrameDraftRef.current);
          setAvatarFrameColor(avatarFrameColorDraftRef.current);
          clearStylePreview(['avatarFrameMode', 'avatarFrameColor']);
          showAvatarFrameNotice('Avatar border saved.');
        }
        setAvatarHasChanges(false);
        setIsEditingAvatar(false);
        router.refresh();
        return { ok: true };
      } else {
        const data = await res.json().catch(() => ({}));
        const msg = data.error || 'Failed to save avatar';
        alert(msg);
        return { ok: false, error: msg };
      }
    } catch (err) {
      const msg = 'Network error. Please try again.';
      alert(msg);
      return { ok: false, error: msg };
    }
  };

  const handleCancelUsername = () => {
    setNewUsername(user?.username || '');
    setSelectedColorIndex(user?.preferred_username_color_index ?? null);
    setUsernameStatus({ type: 'idle', message: null });
    setColorStatus({ type: 'idle', message: null });
    setProfileShowRole(stats?.profileShowRole ?? true);
  };

  const toggleUsernameEditor = () => {
    if (isEditingUsername) {
      handleCancelUsername();
      setIsEditingUsername(false);
      return;
    }
    setNewUsername(user?.username || '');
    setSelectedColorIndex(user?.preferred_username_color_index ?? null);
    setUsernameStatus({ type: 'idle', message: null });
    setColorStatus({ type: 'idle', message: null });
    setProfileShowRole(stats?.profileShowRole ?? true);
    setIsEditingUsername(true);
  };

  const toggleAvatarEditor = () => {
    if (isEditingAvatar) {
      if (avatarHasChanges) {
        setAvatarLeaveError(null);
        setAvatarPendingExit({ kind: 'closeEditor' });
        return;
      }
      setAvatarHasChanges(false);
      setIsEditingAvatar(false);
      return;
    }
    setIsEditingAvatar(true);
  };

  const handleCancelSocials = () => {
    setUsernameStatus({ type: 'idle', message: null });
    setColorStatus({ type: 'idle', message: null });
    setIsEditingSocials(false);
    setSocialLinks(buildInitialSocialRows(initialStats?.profileLinks));
  };

  const handleSaveExtras = async (e) => {
    e?.preventDefault?.();
    setExtrasStatus({ type: 'loading', message: null });
    const songUrlTrimmed = (profileSongUrl ?? '').trim();
    if (songUrlTrimmed) {
      try {
        new URL(songUrlTrimmed);
      } catch (_) {
        setExtrasStatus({ type: 'error', message: 'Please enter a valid song URL (e.g. https://soundcloud.com/... or https://www.youtube.com/...)' });
        return;
      }
    }
    try {
      const res = await fetch('/api/account/profile-extras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_mood_text: (profileMoodText ?? '').trim(),
          profile_mood_emoji: (profileMoodEmoji ?? '').trim(),
          profile_headline: (profileHeadline ?? '').trim(),
          profile_song_url: (profileSongUrl ?? '').trim(),
          profile_song_provider: (profileSongProvider ?? '').trim() || null,
          profile_song_autoplay_enabled: profileSongAutoplay,
          profile_song_provider_glow: profileSongProviderGlow,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || 'Save failed';
        const hint = data.hint ? ` ${data.hint}` : '';
        setExtrasStatus({ type: 'error', message: msg + hint });
        return;
      }
      setExtrasStatus({ type: 'success', message: 'Saved.' });
      setIsEditingExtras(false);
      const moodText = data.profileMoodText ?? (profileMoodText ?? '').trim();
      const moodEmoji = data.profileMoodEmoji ?? (profileMoodEmoji ?? '').trim();
      const headline = data.profileHeadline ?? (profileHeadline ?? '').trim();
      const songUrl = data.profileSongUrl ?? (profileSongUrl ?? '').trim();
      const songProvider = (data.profileSongProvider ?? (profileSongProvider ?? '').trim()) || null;
      const savedAutoplay = data.profileSongAutoplayEnabled !== undefined ? data.profileSongAutoplayEnabled : profileSongAutoplay;
      const savedGlow = data.profileSongProviderGlow !== undefined ? Boolean(data.profileSongProviderGlow) : profileSongProviderGlow;
      setStats((prev) => ({
        ...prev,
        profileMoodText: moodText,
        profileMoodEmoji: moodEmoji,
        profileHeadline: headline,
        profileSongUrl: songUrl,
        profileSongProvider: songProvider,
        profileSongAutoplayEnabled: savedAutoplay,
        profileSongProviderGlow: savedGlow,
      }));
      setProfileMoodText(moodText);
      setProfileMoodEmoji(moodEmoji);
      setProfileHeadline(headline);
      setProfileSongUrl(songUrl);
      setProfileSongProvider(songProvider || '');
      setProfileSongAutoplay(savedAutoplay);
      setProfileSongProviderGlow(savedGlow);
      const refreshRes = await fetch('/api/account/stats');
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        setStats((prev) => {
          const next = { ...refreshed };
          const apiHasExtras =
            (refreshed.profileSongUrl != null && refreshed.profileSongUrl !== '') ||
            (refreshed.profileMoodText != null && refreshed.profileMoodText !== '') ||
            (refreshed.profileHeadline != null && refreshed.profileHeadline !== '');
          if (!apiHasExtras && prev) {
            next.profileMoodText = prev.profileMoodText ?? '';
            next.profileMoodEmoji = prev.profileMoodEmoji ?? '';
            next.profileHeadline = prev.profileHeadline ?? '';
            next.profileSongUrl = prev.profileSongUrl ?? '';
            next.profileSongProvider = prev.profileSongProvider ?? '';
            next.profileSongAutoplayEnabled = prev.profileSongAutoplayEnabled ?? false;
            next.profileCoverMode = prev.profileCoverMode ?? 'cover';
          }
          return next;
        });
        const finalMoodText = refreshed.profileMoodText ?? moodText;
        const finalMoodEmoji = refreshed.profileMoodEmoji ?? moodEmoji;
        const finalHeadline = refreshed.profileHeadline ?? headline;
        const finalSongUrl = refreshed.profileSongUrl ?? songUrl;
        const finalSongProvider = refreshed.profileSongProvider ?? songProvider;
        const finalAutoplay = refreshed.profileSongAutoplayEnabled !== undefined ? refreshed.profileSongAutoplayEnabled : profileSongAutoplay;
        const finalCoverMode = refreshed.profileCoverMode ?? profileCoverMode;
        setProfileMoodText(finalMoodText);
        setProfileMoodEmoji(finalMoodEmoji);
        setProfileHeadline(finalHeadline);
        setProfileSongUrl(finalSongUrl);
        setProfileSongProvider(finalSongProvider ?? '');
        setProfileSongAutoplay(Boolean(finalAutoplay));
        if (finalCoverMode) setProfileCoverMode(finalCoverMode);
      }
      setTimeout(() => setExtrasStatus({ type: 'idle', message: null }), 2000);
    } catch (err) {
      setExtrasStatus({ type: 'error', message: 'Network error' });
    }
  };

  const handleCancelExtras = () => {
    setExtrasStatus({ type: 'idle', message: null });
    setIsEditingExtras(false);
    setProfileMoodText(stats?.profileMoodText ?? '');
    setProfileMoodEmoji(stats?.profileMoodEmoji ?? '');
    setProfileHeadline(stats?.profileHeadline ?? '');
    setProfileSongUrl(stats?.profileSongUrl ?? '');
    setProfileSongProvider(stats?.profileSongProvider ?? '');
    setProfileSongAutoplay(Boolean(stats?.profileSongAutoplayEnabled));
    setProfileSongProviderGlow(stats?.profileSongProviderGlow ?? true);
  };

  const colorOptions = [
    { index: null, name: 'Auto (Default)', color: '#34E1FF' },
    { index: 0, name: 'Cyan', color: '#34E1FF' },
    { index: 1, name: 'Pink', color: '#FF34F5' },
    { index: 2, name: 'Yellow', color: '#FFFF00' },
    { index: 3, name: 'Green', color: '#00FF41' },
    { index: 4, name: 'Orange', color: '#FF6B00' },
    { index: 5, name: 'Purple', color: '#B026FF' },
    { index: 6, name: 'Light Blue', color: '#00D9FF' },
    { index: 7, name: 'Lime', color: '#CCFF00' },
  ];

  const socialPlatforms = [
    { value: 'github', label: 'GitHub' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'soundcloud', label: 'SoundCloud' },
    { value: 'discord', label: 'Discord' },
    { value: 'chatgpt', label: 'ChatGPT' },
  ];

  const toggleDropdown = (index) => {
    setOpenDropdowns(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const closeAllDropdowns = () => {
    setOpenDropdowns({});
  };

  // Extract username from platform URLs
  const extractUsername = (platform, url) => {
    try {
      const parsed = new URL(url);
      const pathname = parsed.pathname;
      
      if (platform === 'soundcloud') {
        // SoundCloud: https://soundcloud.com/username
        const match = pathname.match(/^\/([^\/]+)/);
        return match ? match[1] : null;
      } else if (platform === 'github') {
        // GitHub: https://github.com/username
        const match = pathname.match(/^\/([^\/]+)/);
        return match ? match[1] : null;
      } else if (platform === 'youtube') {
        // YouTube: https://youtube.com/@username or /c/channelname or /user/username
        if (pathname.startsWith('/@')) {
          return pathname.slice(2);
        } else if (pathname.startsWith('/c/')) {
          return pathname.slice(3);
        } else if (pathname.startsWith('/user/')) {
          return pathname.slice(6);
        } else if (pathname.startsWith('/channel/')) {
          return pathname.slice(9);
        }
        return null;
      } else if (platform === 'discord') {
        // Discord: https://discord.com/users/userid or https://discord.gg/invitecode
        // For user profiles, extract username from URL if possible
        if (pathname.startsWith('/users/')) {
          return pathname.slice(7);
        } else if (pathname.startsWith('/gg/')) {
          return pathname.slice(4);
        }
        // For invite links, return the invite code
        return null;
      } else if (platform === 'chatgpt') {
        // ChatGPT: https://chat.openai.com/g/g-xxx or https://chatgpt.com/share/xxx
        // Extract share ID or conversation ID
        if (pathname.startsWith('/g/g-')) {
          return pathname.slice(5);
        } else if (pathname.startsWith('/share/')) {
          return pathname.slice(7);
        }
        return null;
      }
      return null;
    } catch (e) {
      return null;
    }
  };

  // Get platform icon component
  const getSectionLabel = (postType, replyType) => {
    if (replyType) {
      if (replyType === 'post_comment' && postType) {
        return postTypeLabel(postType);
      }
      const replySectionMap = {
        forum_reply: 'General',
        dev_log_comment: 'Development',
        music_comment: 'Music',
        project_reply: 'Projects',
        timeline_comment: 'Announcements',
        event_comment: 'Events'
      };
      return replySectionMap[replyType] || 'General';
    }
    if (postType === 'forum_thread' || postType === 'timeline_update' || postType === 'dev_log' || postType === 'music_post' || postType === 'project' || postType === 'event') {
      return contentTypeLabel(postType, {});
    }
    return postTypeLabel(postType);
  };

  const activityItems = useMemo(() => {
    const recent = stats?.recentActivity || [];
    return recent.map((item) => {
      let href = '#';
      if (item.type === 'thread') {
        const postType = item.postType || item.post_type;
        if (postType === 'forum_thread' || postType === 'timeline_update' || postType === 'dev_log' || postType === 'music_post' || postType === 'project' || postType === 'event') {
          href = contentTypeViewPath(postType, { id: item.id }) || '#';
        } else if (postType) {
          href = `${postTypePath(postType)}/${item.id}`;
        }
      } else {
        const replyType = item.replyType || item.reply_type;
        const threadId = item.thread_id;
        if (replyType === 'forum_reply') href = `/lobby/${threadId}`;
        else if (replyType === 'dev_log_comment') href = `/devlog/${threadId}`;
        else if (replyType === 'music_comment') href = `/music/${threadId}`;
        else if (replyType === 'project_reply') href = `/projects/${threadId}`;
        else if (replyType === 'timeline_comment') href = `/announcements/${threadId}`;
        else if (replyType === 'event_comment') href = `/events/${threadId}`;
        else if (replyType === 'post_comment' && (item.post_type || item.postType)) href = `${postTypePath(item.post_type || item.postType)}/${threadId}`;
      }
      const postType = item.postType || item.post_type;
      const replyType = item.replyType || item.reply_type;
      const section = getSectionLabel(postType, replyType);
      const title = item.type === 'thread' ? item.title : item.thread_title;
      const timeStr = formatDateTime(item.created_at);
      return {
        key: `${item.type}-${item.id}`,
        type: item.type,
        href,
        section,
        title,
        timeStr,
      };
    });
  }, [stats?.recentActivity]);

  const getPlatformIcon = (platform) => {
    const iconMap = {
      github: '/icons/social/github.png',
      youtube: '/icons/social/youtube.png',
      soundcloud: '/icons/social/soundcloud.png',
      discord: '/icons/social/discord.png',
      chatgpt: '/icons/social/chatgpt.png',
    };
    
    const iconPath = iconMap[platform];
    if (!iconPath) return '🔗';
    
    return (
      <Image
        src={iconPath}
        alt={platform}
        width={16}
        height={16}
        style={{ display: 'block', flexShrink: 0 }}
      />
    );
  };

  const handleSocialLinkChange = (index, field, value) => {
    const updated = [...socialLinks];
    updated[index] = { ...updated[index], [field]: value };
    setSocialLinks(updated);
  };

  const tabBase = {
    padding: '8px 12px',
    background: 'transparent',
    border: '1px solid rgba(52, 225, 255, 0.2)',
    borderRadius: '8px',
    borderBottom: '1px solid rgba(52, 225, 255, 0.2)',
    cursor: 'pointer',
    fontSize: '15px',
    whiteSpace: 'nowrap',
    width: '100%',
    textAlign: 'center',
    boxSizing: 'border-box'
  };

  useEffect(() => {
    if (profileSubTab) {
      setEditProfileSubTab(profileSubTab);
    }
    if (autoEdit && profileSubTab) {
      if (profileSubTab === 'avatar') setIsEditingAvatar(true);
      else if (profileSubTab === 'mood') setIsEditingExtras(true);
      else if (profileSubTab === 'username') setIsEditingUsername(true);
      else if (profileSubTab === 'socials') setIsEditingSocials(true);
    }
  }, [profileSubTab, autoEdit]);
  const renderTabLabel = (tab) => {
    if (tab.id === 'username') {
      return (
        <span className="account-edit-tab-label">
          User<wbr />name
        </span>
      );
    }
    if (tab.id === 'mood') {
      return (
        <span className="account-edit-tab-label">
          Mood &<wbr /> Song
        </span>
      );
    }
    return (
      <span className="account-edit-tab-label">
        {tab.label}
      </span>
    );
  };
  const getTabClassName = (tab) => {
    const classes = ['account-edit-tab'];
    if (tab.id === 'username') classes.push('account-edit-tab--username');
    if (tab.id === 'mood') classes.push('account-edit-tab--mood');
    if (tab.id === editProfileSubTab) classes.push('account-edit-tab--active');
    return classes.join(' ');
  };
  const roleLabel = user?.role === 'admin' ? 'Drip Warden' : user?.role === 'mod' ? 'Drip Guardian' : user?.role === 'drip_nomad' ? 'Drip Nomad' : 'Driplet';
  const roleColor = user?.role === 'admin' ? 'var(--role-admin)' : user?.role === 'mod' ? 'var(--role-mod)' : 'var(--role-user)';
  const [defaultProfileTab, setDefaultProfileTab] = useState(stats?.defaultProfileTab ?? null);
  const [defaultTabSaving, setDefaultTabSaving] = useState(false);
  const [guestbookEntries, setGuestbookEntries] = useState([]);
  const [guestbookDeletingId, setGuestbookDeletingId] = useState(null);
  useEffect(() => {
    if (stats?.defaultProfileTab !== undefined) setDefaultProfileTab(stats.defaultProfileTab ?? null);
  }, [stats?.defaultProfileTab]);
  useEffect(() => {
    if (editProfileSubTab !== 'guestbook' || !user?.username) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/user/${encodeURIComponent(user.username)}/guestbook`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled && data.entries) setGuestbookEntries(data.entries);
      } catch (_) {
        if (!cancelled) setGuestbookEntries([]);
      }
    })();
    return () => { cancelled = true; };
  }, [editProfileSubTab, user?.username]);
  useEffect(() => {
    if (editProfileSubTab !== 'username') {
      setIsEditingUsername(false);
    }
    if (editProfileSubTab !== 'avatar') {
      setIsEditingAvatar(false);
      setAvatarHasChanges(false);
    }
  }, [editProfileSubTab]);
  const handleGuestbookDelete = async (id) => {
    if (!id || guestbookDeletingId) return;
    setGuestbookDeletingId(id);
    try {
      const res = await fetch(`/api/account/guestbook/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) setGuestbookEntries((prev) => prev.filter((e) => e.id !== id));
    } finally {
      setGuestbookDeletingId(null);
    }
  };

  const GALLERY_MAX = 10;
  const GALLERY_COLS = 5;
  const [galleryEntries, setGalleryEntries] = useState([]);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryDeletingId, setGalleryDeletingId] = useState(null);
  const [galleryCoverId, setGalleryCoverId] = useState(null);
  const [galleryModalEntry, setGalleryModalEntry] = useState(null);
  const [galleryUploadError, setGalleryUploadError] = useState(null);
  const displayedGalleryEntries = galleryEntries.slice(0, GALLERY_MAX);
  const coverPreviewEntry = galleryEntries.find((entry) => entry.is_cover);
  useEffect(() => {
    if (editProfileSubTab !== 'gallery') return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/account/gallery');
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled && data.entries) setGalleryEntries(data.entries);
      } catch (_) {
        if (!cancelled) setGalleryEntries([]);
      }
    })();
    return () => { cancelled = true; };
  }, [editProfileSubTab]);
  const handleGalleryUpload = async (e) => {
    e.preventDefault();
    setGalleryUploadError(null);
    const form = e.target;
    const fileInput = form.querySelector('input[type="file"]');
    const captionInput = form.querySelector('input[name="caption"]');
    if (!fileInput?.files?.length || galleryUploading) return;
    if (galleryEntries.length >= GALLERY_MAX) {
      setGalleryUploadError('Gallery limited to 10 uploads.');
      return;
    }
    const file = fileInput.files[0];
    setGalleryUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      if (captionInput?.value?.trim()) fd.append('caption', captionInput.value.trim());
      const res = await fetch('/api/account/gallery', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.entry) {
        setGalleryEntries((prev) => [...prev, data.entry].slice(0, GALLERY_MAX));
        form.reset();
      } else {
        setGalleryUploadError(data.error || 'Upload failed');
      }
    } catch (_) {
      setGalleryUploadError('Upload failed');
    } finally {
      setGalleryUploading(false);
    }
  };
  const handleGalleryDelete = async (id) => {
    if (!id || galleryDeletingId) return;
    setGalleryDeletingId(id);
    try {
      const res = await fetch(`/api/account/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) setGalleryEntries((prev) => prev.filter((e) => e.id !== id));
    } finally {
      setGalleryDeletingId(null);
    }
  };
  const handleGallerySetCover = async (id) => {
    if (!id || galleryCoverId) return;
    setGalleryCoverId(id);
    setCoverFeedbackMessage(null); // Clear previous feedback
    setCoverFeedbackType('loading');
    try {
      const res = await fetch(`/api/account/gallery/${encodeURIComponent(id)}`, { method: 'PATCH' });
      if (res.ok) {
        setGalleryEntries((prev) => prev.map((e) => ({ ...e, is_cover: e.id === id })));
        setCoverFeedbackMessage('Cover photo set!');
        setCoverFeedbackType('success');
      } else {
        const data = await res.json().catch(() => ({}));
        setCoverFeedbackMessage(data.error || 'Failed to set cover photo.');
        setCoverFeedbackType('error');
      }
    } catch (_) {
      setCoverFeedbackMessage('Network error. Failed to set cover photo.');
      setCoverFeedbackType('error');
    } finally {
      setGalleryCoverId(null);
      setTimeout(() => {
        setCoverFeedbackMessage(null);
        setCoverFeedbackType('idle');
      }, 3000); // Clear feedback after 3 seconds
    }
  };

  const handleCoverModeChange = async (mode) => {
    if (!mode || coverModeSaving) return;
    const previous = profileCoverMode;
    setProfileCoverMode(mode);
    setCoverModeSaving(true);
    try {
      const res = await fetch('/api/account/profile-cover-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_cover_mode: mode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileCoverMode(previous);
        return;
      }
      const saved = data.profileCoverMode || mode;
      setProfileCoverMode(saved);
      setStats((prev) => (prev ? { ...prev, profileCoverMode: saved } : prev));
    } finally {
      setCoverModeSaving(false);
    }
  };
  const handleDefaultTabChange = async (value) => {
    const v = value === 'none' || value === '' ? null : value;
    const previous = stats?.defaultProfileTab ?? null;
    setDefaultTabSaving(true);
    try {
      const res = await fetch('/api/account/default-profile-tab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ default_profile_tab: v }),
      });
      if (res.ok) {
        const data = await res.json();
        const saved = data.default_profile_tab ?? null;
        setDefaultProfileTab(saved);
        setStats(prev => prev ? { ...prev, defaultProfileTab: saved } : prev);
      } else {
        setDefaultProfileTab(previous);
      }
    } catch (_) {
      setDefaultProfileTab(previous);
    } finally {
      setDefaultTabSaving(false);
    }
  };

  const handleSubTabChange = (tabId) => {
    if (tabId === editProfileSubTab) return;
    if (editProfileSubTab === 'avatar' && hasAvatarUnsaved) {
      setAvatarLeaveError(null);
      setAvatarPendingExit({ kind: 'subtab', tabId });
      return;
    }
    if (editProfileSubTab === 'avatar') {
      setIsEditingAvatar(false);
      setAvatarHasChanges(false);
    }
    setEditProfileSubTab(tabId);
  };

  const selectedColorOption = colorOptions.find((option) => option.index === selectedColorIndex)
    ?? colorOptions.find((option) => option.index === (user?.preferred_username_color_index ?? null))
    ?? colorOptions[0];
  const selectedColorLabel = selectedColorOption?.name || 'Auto (Default)';
  const currentUsernameColorIndex = user?.username
    ? getUsernameColorIndex(user.username, { preferredColorIndex: user?.preferred_username_color_index ?? null })
    : 0;
  const currentUsernameColorHex = USERNAME_COLOR_PALETTE[currentUsernameColorIndex] || '#34E1FF';
  const effectiveAvatarFrameColor = avatarFrameColorDraft || currentUsernameColorHex;

  return (
    <>
      <section className="card account-card neon-outline-card">
      <div
        className="account-tabs"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
          gap: '12px',
          marginBottom: activeTab === 'profile' ? '4px' : '8px',
          width: '100%',
          minWidth: 0
        }}
      >
        <button
          type="button"
          onClick={() => handleTabChange('account')}
          style={{
            ...tabBase,
            borderBottom: activeTab === 'account' ? '3px solid var(--accent)' : '1px solid rgba(52, 225, 255, 0.2)',
            color: activeTab === 'account' ? 'var(--accent)' : 'var(--muted)',
            fontWeight: activeTab === 'account' ? '600' : '400'
          }}
        >
          Account
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('profile')}
          style={{
            ...tabBase,
            borderBottom: activeTab === 'profile' ? '3px solid var(--accent)' : '1px solid rgba(52, 225, 255, 0.2)',
            color: activeTab === 'profile' ? 'var(--accent)' : 'var(--muted)',
            fontWeight: activeTab === 'profile' ? '600' : '400'
          }}
        >
          Edit profile
        </button>
      </div>



      {activeTab === 'account' && (
        <div>
          <div className="account-page-title-wrap">
            <h2 className="section-title">Account Settings</h2>
          </div>
<hr style={{ marginTop: 0, marginBottom: '10px', border: 'none', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }} />

          {user ? (
            <AccountSettings user={user} guardRef={accountSettingsGuardRef} />
          ) : (
            <ClaimUsernameForm noCardWrapper={true} />
          )}
        </div>
      )}

      {activeTab === 'profile' && user && stats && (
        <div style={{ minWidth: 0, maxWidth: '100%' }}>
          <div className="account-page-title-wrap">
            <h2 className="section-title">Profile Settings</h2>
          </div>
          <hr style={{ marginTop: 0, marginBottom: '10px', border: 'none', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }} />
          <div className="account-edit-card account-edit-card--tabs-bottom neon-outline-card">
            {/* Layout: Row 1 = avatar + mini preview + Edit Avatar (right). Row 2 = username + Edit Username (right). Then role, mood, song, headline. */}
            <div
              className={`account-profile-preview${coverPreviewEntry ? ' account-profile-preview--with-cover' : ''}`}
              data-cover-mode={coverPreviewEntry ? profileCoverMode : undefined}
              style={coverPreviewEntry ? { '--profile-cover-image': `url(/api/media/${coverPreviewEntry.image_key})` } : undefined}
            >
              <div className="account-profile-preview-section account-profile-preview-identity">
                <div className="account-profile-preview-avatar-container">
                  {user.avatar_key ? (
                    <AvatarImage src={getAvatarUrl(user.avatar_key)} alt="" size={96} loading="eager" />
                  ) : (
                    <div className="no-avatar-placeholder">No avatar</div>
                  )}
                </div>

                <div className="account-profile-preview-identity-info">
                  <Username
                    name={user.username}
                    colorIndex={getUsernameColorIndex(user.username, { preferredColorIndex: user.preferred_username_color_index })}
                    avatarKey={undefined}
                    href={null}
                    style={{
                      fontSize: 'clamp(20px, 4.5vw, 26px)',
                      fontWeight: '700',
                      wordBreak: 'normal',
                      overflowWrap: 'normal',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      minWidth: 0,
                      maxWidth: '100%',
                      display: 'inline-flex',
                      lineHeight: '1.2',
                      direction: 'ltr',
                    }}
                  />
                  <div className="account-profile-preview-role-label" style={{ color: roleColor }}>
                    {roleLabel}
                  </div>
                </div>
              </div>

              <div className="account-profile-preview-section account-profile-preview-status">
                {(stats.profileMoodText || stats.profileMoodEmoji) && (
                  <div className="account-profile-preview-status-row">
                    <span className="account-profile-preview-status-label">Mood:</span>
                    <div className="profile-mood-chip" style={accountMoodChipStyle}>
                      <span>
                        {stats.profileMoodEmoji}
                        {stats.profileMoodEmoji ? ' ' : ''}
                        {stats.profileMoodText}
                      </span>
                    </div>
                  </div>
                )}
                {stats.profileHeadline && (
                  <div className="account-profile-preview-status-row">
                    <span className="account-profile-preview-status-label">Status:</span>
                    <span className="account-profile-preview-status-text">{stats.profileHeadline}</span>
                  </div>
                )}
                {(stats.profileSongUrl || stats.profileSongProvider) && (() => {
                  const rawProviderKey = String(stats.profileSongProvider || '').toLowerCase().trim();
                  const providerKey = rawProviderKey === 'youtube-music' ? 'youtube' : rawProviderKey;
                  const fallbackLabel = statsSongProviderLabel || 'Song';
                  const fallbackAbbr = fallbackLabel.charAt(0).toUpperCase();
                  const providerMeta = getSongProviderMeta(providerKey, { label: fallbackLabel, abbr: fallbackAbbr });
                  const descriptor = getSongDescriptor(stats.profileSongUrl) || providerMeta.label;
                  const songLink = stats.profileSongUrl?.trim();
                  const SongPillWrapper = songLink ? 'a' : 'span';
                  return (
                    <div className="account-profile-preview-status-row account-profile-preview-song-row">
                      <span className="account-profile-preview-status-label">Song:</span>
                      <SongPillWrapper
                        href={songLink}
                        target={songLink ? '_blank' : undefined}
                        rel={songLink ? 'noopener noreferrer' : undefined}
                        className="account-profile-preview-song-pill"
                        style={{
                          borderColor: providerMeta.color,
                          color: '#fff',
                          '--song-provider-color': providerMeta.color,
                        }}
                      >
                        <span className="account-profile-preview-song-pill-provider">{providerMeta.label}</span>
                        <span className="account-profile-preview-song-pill-separator" aria-hidden="true" />
                        <span className="account-profile-preview-song-pill-text">{descriptor}</span>
                      </SongPillWrapper>
                    </div>
                  );
                })()}
              </div>
            </div>

            <ErrlTabSwitcher
              tabs={EDIT_PROFILE_SUB_TABS}
              activeTab={editProfileSubTab}
              onTabChange={handleSubTabChange}
              className=""
              renderTabLabel={renderTabLabel}
              getTabClassName={getTabClassName}
              colorSequence={TAB_COLOR_SEQUENCE}
            />

            {editProfileSubTab === 'username' && (
              <div className="account-edit-panel">
                <h2 className="section-title" style={{ margin: 0 }}>Username</h2>
                <p className="muted" style={{ fontSize: '12px', marginBottom: '4px', marginTop: '0' }}>Update your handle and color.</p>
                <div
                  style={{
                    border: '1px solid rgba(52, 225, 255, 0.2)',
                    borderRadius: '10px',
                    background: 'rgba(2, 7, 10, 0.35)',
                    padding: '10px 12px',
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto',
                    gap: '10px',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Username:</span>
                      <Username
                        name={user.username}
                        colorIndex={getUsernameColorIndex(user.username, { preferredColorIndex: user.preferred_username_color_index })}
                        href={null}
                        style={{ fontSize: '15px', fontWeight: 700, minWidth: 0 }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Color:</span>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '50%',
                          border: '1px solid rgba(255,255,255,0.35)',
                          background:
                            selectedColorOption.index === null
                              ? 'repeating-linear-gradient(45deg, rgba(52, 225, 255, 0.3), rgba(52, 225, 255, 0.3) 4px, transparent 4px, transparent 8px)'
                              : selectedColorOption.color
                        }}
                      />
                      <span style={{ fontSize: '13px' }}>{selectedColorLabel}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      Role badge on profile: {profileShowRole ? 'Shown' : 'Hidden'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', alignSelf: 'stretch' }}>
                    <button
                      type="button"
                      onClick={toggleUsernameEditor}
                      className="account-edit-profile-btn"
                      style={{
                        borderRadius: '999px',
                        border: 'none',
                        background: isEditingUsername ? 'rgba(52, 225, 255, 0.3)' : 'linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9))',
                        color: '#001018',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '600',
                        padding: '2px 10px',
                        lineHeight: '1.2',
                        opacity: 1,
                        width: 'auto',
                        minWidth: '110px'
                      }}
                    >
                      {isEditingUsername ? 'Close' : 'Edit username'}
                    </button>
                  </div>
                </div>
                {isEditingUsername && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', marginTop: '8px', width: '100%' }}>
                      <input
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        placeholder="username"
                        pattern="[a-z0-9_]{3,20}"
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid rgba(52, 225, 255, 0.3)',
                          background: 'rgba(2, 7, 10, 0.6)',
                          color: 'var(--ink)',
                          fontSize: '14px',
                          minWidth: 0,
                          width: '100%',
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSaveUsername}
                        disabled={usernameStatus.type === 'loading'}
                        style={{
                          fontSize: '12px',
                          padding: '6px 12px',
                          background: 'var(--accent)',
                          border: 'none',
                          borderRadius: '6px',
                          color: 'var(--bg)',
                          cursor: usernameStatus.type === 'loading' ? 'not-allowed' : 'pointer',
                          width: '100%',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {usernameStatus.type === 'loading' ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Color:</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                          {colorOptions.map((option) => {
                            const isSelected = selectedColorIndex === option.index;
                            const disabled = usernameStatus.type === 'loading';
                            return (
                              <button
                                key={option.index ?? 'auto'}
                                type="button"
                                onClick={() => !disabled && setSelectedColorIndex(option.index)}
                                disabled={disabled}
                                title={option.name}
                                className="color-picker-btn"
                                style={{
                                  minHeight: 0,
                                  width: 18,
                                  height: 18,
                                  borderRadius: '50%',
                                  border: isSelected ? '2px solid var(--accent)' : '1px solid rgba(52, 225, 255, 0.3)',
                                  background:
                                    option.index === null
                                      ? 'repeating-linear-gradient(45deg, rgba(52, 225, 255, 0.3), rgba(52, 225, 255, 0.3) 4px, transparent 4px, transparent 8px)'
                                      : option.color,
                                  cursor: disabled ? 'default' : 'pointer',
                                  padding: 0,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '13px',
                          cursor: 'pointer',
                          flexShrink: 0,
                          color: 'rgba(255, 255, 255, 0.65)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={profileShowRole}
                          onChange={(e) => setProfileShowRole(e.target.checked)}
                          style={{ margin: 0, accentColor: 'rgba(255, 255, 255, 0.6)' }}
                        />
                        <span>Show role on profile</span>
                      </label>
                    </div>
                  </>
                )}
                {usernameStatus.message && (usernameStatus.type === 'error' || usernameStatus.type === 'success') && <span style={{ fontSize: '12px', color: usernameStatus.type === 'error' ? '#ff6b6b' : '#00f5a0', marginTop: '4px', display: 'block', textAlign: 'center' }}>{usernameStatus.message}</span>}
              </div>
            )}
            {editProfileSubTab === 'avatar' && (
              <div className="account-edit-panel">
                <div style={{ marginBottom: '8px' }}>
                  <h2 className="section-title" style={{ margin: 0 }}>Avatar</h2>
                  <span className="muted" style={{ fontSize: '12px' }}>Shown across the forum — edits preview live until you save.</span>
                </div>
                <div className="account-avatar-summary">
                  <div className="account-avatar-summary__content">
                    <div
                      className="account-avatar-summary__previews"
                      style={{ '--avatar-frame-color': effectiveAvatarFrameColor }}
                    >
                      {user.avatar_key ? (
                        <>
                          <span className={`account-avatar-summary__frame account-avatar-summary__frame--lg is-${avatarFrameDraft || 'glow'}`}>
                            <AvatarImage src={getAvatarUrl(user.avatar_key)} alt="Avatar preview" size={72} loading="eager" />
                          </span>
                          <span className={`account-avatar-summary__frame account-avatar-summary__frame--sm is-${avatarFrameDraft || 'glow'}`}>
                            <AvatarImage src={getAvatarUrl(user.avatar_key)} alt="Mini avatar preview" size={36} loading="eager" />
                          </span>
                        </>
                      ) : (
                        <div className="no-avatar-placeholder" style={{ width: '72px', height: '72px' }}>No avatar</div>
                      )}
                    </div>
                    <div className="account-avatar-summary__meta">
                      <div style={{ fontSize: '13px' }}>Full &amp; mini sizes</div>
                      <div className="muted" style={{ fontSize: '12px' }}>Open the editor to customize face, eyes, and mouth.</div>
                    </div>
                  </div>
                  <div className="account-avatar-summary__action">
                    <button
                      type="button"
                      onClick={toggleAvatarEditor}
                      className="account-edit-profile-btn"
                      style={{
                        borderRadius: '999px',
                        border: isEditingAvatar ? '1px solid rgba(52, 225, 255, 0.45)' : 'none',
                        background: isEditingAvatar ? 'rgba(52, 225, 255, 0.14)' : 'linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9))',
                        color: isEditingAvatar ? '#ecf9ff' : '#001018',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '600',
                        padding: '8px 16px',
                        minHeight: '34px',
                        lineHeight: '1.2',
                        width: 'auto',
                        minWidth: '110px'
                      }}
                    >
                      {isEditingAvatar ? 'Close' : 'Edit avatar'}
                    </button>
                  </div>
                </div>
                {isEditingAvatar && (
                  <AvatarCustomizer
                    onSave={handleAvatarSave}
                    initialState={avatarInitialState}
                    onChanges={setAvatarHasChanges}
                    saveRef={avatarSaveRef}
                    key={user?.avatar_state || 'avatar-empty'}
                    previewAvatarKey={user?.avatar_key}
                  />
                )}
                <div className="errl-studio-field" style={{ marginTop: '12px' }}>
                  <span>Border style</span>
                  <AvatarFramePicker
                    value={avatarFrameDraft || 'glow'}
                    defaultValue="glow"
                    onSelect={handleSelectAvatarFrame}
                    avatarSrc={user.avatar_key ? getAvatarUrl(user.avatar_key) : null}
                    username={user.username}
                    usernameColorIndex={currentUsernameColorIndex}
                    frameColor={effectiveAvatarFrameColor}
                    selectedColor={avatarFrameColorDraft}
                    usernameColorHex={currentUsernameColorHex}
                    onColorSelect={handleSelectAvatarFrameColor}
                  />
                  {avatarFrameDirty ? (
                    <div className="errl-studio-quick-savebar" role="region" aria-label="Unsaved avatar border changes">
                      <span className="errl-studio-quick-savebar__label">
                        <span className="errl-studio-savebar__dot" aria-hidden="true" />
                        <span>Unsaved border change</span>
                      </span>
                      <div className="errl-studio-quick-savebar__actions">
                        <button
                          type="button"
                          className="errl-studio-reset-btn"
                          onClick={handleDiscardAvatarFrame}
                        >
                          Discard
                        </button>
                        <button
                          type="button"
                          className="errl-studio-save-btn errl-studio-save-btn--sm"
                          onClick={handleSaveAvatarFrame}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {avatarFrameNotice ? (
                    <div className="errl-studio-notice" role="status" aria-live="polite">
                      {avatarFrameNotice}
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {editProfileSubTab && editProfileSubTab !== 'username' && editProfileSubTab !== 'avatar' && (
            <div className="account-edit-tab-content account-edit-tab-content--above">
              {editProfileSubTab === 'mood' && (
                <div className="account-edit-panel">
                <h2 className="section-title" style={{ margin: 0 }}>Mood & Song</h2>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '2px' }}>
                  <span className="muted" style={{ fontSize: '13px' }}>Shown on your public profile header.</span>
                  <button
                    type="button"
                    onClick={() => { setIsEditingExtras(true); setIsEditingUsername(false); setIsEditingSocials(false); setUsernameStatus({ type: 'idle', message: null }); setColorStatus({ type: 'idle', message: null }); }}
                    disabled={isEditingExtras}
                    style={{ borderRadius: '999px', border: 'none', background: isEditingExtras ? 'rgba(52, 225, 255, 0.3)' : 'linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9))', color: '#001018', cursor: isEditingExtras ? 'default' : 'pointer', fontSize: '12px', fontWeight: '600', padding: '2px 10px', lineHeight: '1.2', opacity: isEditingExtras ? 0.6 : 1 }}
                  >
                    {isEditingExtras ? 'Editing…' : 'Edit Mood & Song'}
                  </button>
                </div>
                {!isEditingExtras ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                    {(profileMoodText || profileMoodEmoji) && <div><span style={{ color: 'var(--muted)' }}>Mood:</span> <span>{profileMoodEmoji}{profileMoodEmoji ? ' ' : ''}{profileMoodText}</span></div>}
                    {profileHeadline && <div><span style={{ color: 'var(--muted)' }}>Status:</span> <span>{profileHeadline}</span></div>}
                    {(profileSongUrl || profileSongProvider) && <div><span style={{ color: 'var(--muted)' }}>Song:</span> <span>{profileSongProvider ? profileSongProviderLabelText : ''} {profileSongUrl ? <a href={profileSongUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>{profileSongUrl}</a> : ''}</span></div>}
                    {!profileMoodText && !profileMoodEmoji && !profileHeadline && !profileSongUrl && <div className="muted" style={{ fontSize: '12px' }}>No mood or song set. Click Edit to add.</div>}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Mood</label>
                      <select
                        className="account-basic-select"
                        value={MOOD_OPTIONS.some(o => o.text === profileMoodText && o.emoji === profileMoodEmoji) ? MOOD_OPTIONS.find(o => o.text === profileMoodText && o.emoji === profileMoodEmoji).value : (profileMoodText || profileMoodEmoji ? 'custom' : '')}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'custom') return;
                          const opt = MOOD_OPTIONS.find(o => o.value === v);
                          if (opt) { setProfileMoodText(opt.text); setProfileMoodEmoji(opt.emoji); }
                        }}
                      >
                        <option value="">None</option>
                        {profileMoodText || profileMoodEmoji ? (MOOD_OPTIONS.every(o => o.text !== profileMoodText || o.emoji !== profileMoodEmoji) ? <option value="custom">{profileMoodEmoji}{profileMoodEmoji ? ' ' : ''}{profileMoodText || 'Custom'}</option> : null) : null}
                        {MOOD_OPTIONS.filter(o => o.value).map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.emoji}{opt.emoji ? ' ' : ''}{opt.text}</option>
                        ))}
                      </select>
                    </div>
                    <div><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Status (optional)</label><input type="text" value={profileHeadline} onChange={(e) => setProfileHeadline(e.target.value)} placeholder="Short tagline" maxLength={300} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(52, 225, 255, 0.3)', background: 'rgba(2, 7, 10, 0.6)', color: 'var(--ink)', fontSize: '13px' }} /></div>
                    <div>
                      <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Song URL</label>
                      <input
                        type="url"
                        value={profileSongUrl}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProfileSongUrl(v);
                          setProfileSongProvider(detectProviderFromUrl(v) || '');
                        }}
                        placeholder="https://soundcloud.com/... or YouTube, Spotify, etc."
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(52, 225, 255, 0.3)', background: 'rgba(2, 7, 10, 0.6)', color: 'var(--ink)', fontSize: '13px' }}
                      />
                      {profileSongUrl.trim() ? (
                        <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                          Detected: {getSongProviderMeta(profileSongProvider || detectProviderFromUrl(profileSongUrl)).label}
                        </div>
                      ) : null}
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}><input type="checkbox" checked={profileSongAutoplay} onChange={(e) => setProfileSongAutoplay(e.target.checked)} /><span>Autoplay song on profile (off by default)</span></label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={profileSongProviderGlow} onChange={(e) => setProfileSongProviderGlow(e.target.checked)} />
                      <span>Show song provider color glow behind player</span>
                    </label>
                  </div>
                )}
                {isEditingExtras && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%', marginTop: '8px' }}>
                    <button type="button" onClick={handleSaveExtras} disabled={extrasStatus.type === 'loading'} style={{ fontSize: '12px', padding: '6px 12px', flex: '1 1 auto', background: 'var(--accent)', border: 'none', borderRadius: '6px', color: 'var(--bg)', cursor: extrasStatus.type === 'loading' ? 'not-allowed' : 'pointer', opacity: extrasStatus.type === 'loading' ? 0.6 : 1, whiteSpace: 'nowrap' }}>{extrasStatus.type === 'loading' ? 'Saving…' : 'Save'}</button>
                    <button type="button" onClick={handleCancelExtras} disabled={extrasStatus.type === 'loading'} style={{ fontSize: '12px', padding: '6px 12px', flex: '1 1 auto', background: 'transparent', border: '1px solid rgba(52, 225, 255, 0.3)', borderRadius: '6px', color: 'var(--muted)', cursor: extrasStatus.type === 'loading' ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>Cancel</button>
                  </div>
                )}
                {extrasStatus.message && <div style={{ fontSize: '12px', color: (extrasStatus.type === 'error') ? '#ff6b6b' : (extrasStatus.type === 'success') ? '#00f5a0' : 'var(--muted)' }}>{extrasStatus.message}</div>}
                </div>
              )}

              {editProfileSubTab === 'socials' && (
                <div className="account-edit-panel">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                  <h2 className="section-title" style={{ margin: 0, marginBottom: 0 }}>Socials</h2>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={defaultProfileTab === 'socials'} onChange={(e) => handleDefaultTabChange(e.target.checked ? 'socials' : 'none')} disabled={defaultTabSaving} style={{ margin: 0 }} />
                    <span>Show expanded on your public profile by default</span>
                  </label>
                </div>
                <p className="muted" style={{ fontSize: '12px', marginBottom: '2px' }}>These links appear on your profile in the Socials tab (Lately).</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: '12px' }}>
                  <div style={{ minWidth: 0 }}>
                    {/* Social Links Display - only show when NOT editing socials */}
                    {!isEditingSocials && stats?.profileLinks && stats.profileLinks.length > 0 && (
                      <div>
                        <strong>Socials:</strong>
                        <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                        {stats.profileLinks.map((link) => {
                          if (typeof link !== 'object' || !link.platform || !link.url) return null;
                          const platformData = socialPlatforms.find(p => p.value === link.platform);
                          if (!platformData) return null;
                          const username = extractUsername(link.platform, link.url);
                          const isSoundCloud = link.platform === 'soundcloud';
                          return (
                            <a
                              key={link.platform}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                border: isSoundCloud 
                                  ? '1px solid rgba(255, 107, 0, 0.3)' 
                                  : '1px solid rgba(52, 225, 255, 0.3)',
                                background: isSoundCloud 
                                  ? 'rgba(255, 107, 0, 0.05)' 
                                  : 'rgba(52, 225, 255, 0.05)',
                                color: 'var(--accent)',
                                textDecoration: 'none',
                                fontSize: '13px',
                                transition: 'all 0.2s ease',
                                cursor: 'pointer',
                                width: 'fit-content'
                              }}
                              title={platformData.label}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = isSoundCloud 
                                  ? 'rgba(255, 107, 0, 0.15)' 
                                  : 'rgba(52, 225, 255, 0.15)';
                                e.currentTarget.style.borderColor = isSoundCloud 
                                  ? 'rgba(255, 107, 0, 0.6)' 
                                  : 'rgba(52, 225, 255, 0.6)';
                                e.currentTarget.style.boxShadow = isSoundCloud 
                                  ? '0 0 12px rgba(255, 107, 0, 0.4)' 
                                  : '0 0 12px rgba(52, 225, 255, 0.4)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = isSoundCloud 
                                  ? 'rgba(255, 107, 0, 0.05)' 
                                  : 'rgba(52, 225, 255, 0.05)';
                                e.currentTarget.style.borderColor = isSoundCloud 
                                  ? 'rgba(255, 107, 0, 0.3)' 
                                  : 'rgba(52, 225, 255, 0.3)';
                                e.currentTarget.style.boxShadow = 'none';
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {getPlatformIcon(link.platform)}
                              </span>
                              {username && (
                                <span style={{ color: 'var(--ink)', fontSize: '13px', whiteSpace: 'nowrap' }}>{username}</span>
                              )}
                            </a>
                          );
                        })}
                        </div>
                      </div>
                    )}

                    {/* Social Media Links - only show when editing socials */}
                    {isEditingSocials && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                        <strong style={{ fontSize: '14px' }}>Social Links:</strong>
                        <p className="muted" style={{ fontSize: '12px', marginTop: '-2px' }}>Check &quot;Show on profile card&quot; to display up to {FEATURED_SOCIALS_MAX} links on your main profile card.</p>
                        {socialLinks.map((link, index) => {
                          const featuredCount = socialLinks.filter(l => l.featured).length;
                          const atFeaturedMax = featuredCount >= FEATURED_SOCIALS_MAX && !link.featured;
                          return (
                          <div key={`${link.platform}-${index}`} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', position: 'relative' }}>
                            <div style={{ position: 'relative', flexShrink: 0 }} data-dropdown-container>
                              <button
                                type="button"
                                onClick={() => toggleDropdown(index)}
                                disabled={usernameStatus.type === 'loading'}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '6px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid rgba(52, 225, 255, 0.3)',
                                  background: 'rgba(2, 7, 10, 0.6)',
                                  color: 'var(--ink)',
                                  fontSize: '11px',
                                  width: '100px',
                                  cursor: usernameStatus.type === 'loading' ? 'not-allowed' : 'pointer',
                                  opacity: usernameStatus.type === 'loading' ? 0.6 : 1,
                                  justifyContent: 'space-between'
                                }}
                              >
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, flex: 1 }}>
                                  {getPlatformIcon(link.platform)}
                                  <span style={{ fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {socialPlatforms.find(p => p.value === link.platform)?.label || link.platform}
                                  </span>
                                </span>
                                <span style={{ fontSize: '9px', opacity: 0.7, flexShrink: 0 }}>▼</span>
                              </button>
                              {openDropdowns[index] && (
                                <div
                                  style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 0,
                                    zIndex: 1000,
                                    marginTop: '4px',
                                    borderRadius: '6px',
                                    border: '1px solid rgba(52, 225, 255, 0.3)',
                                    background: 'rgba(2, 7, 10, 0.95)',
                                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                                    minWidth: '100px',
                                    overflow: 'hidden'
                                  }}
                                >
                                  {socialPlatforms.map(platform => (
                                    <button
                                      key={platform.value}
                                      type="button"
                                      onClick={() => {
                                        handleSocialLinkChange(index, 'platform', platform.value);
                                        toggleDropdown(index);
                                      }}
                                      disabled={usernameStatus.type === 'loading'}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        width: '100%',
                                        padding: '6px 8px',
                                        border: 'none',
                                        background: link.platform === platform.value ? 'rgba(52, 225, 255, 0.2)' : 'transparent',
                                        color: 'var(--ink)',
                                        fontSize: '11px',
                                        cursor: usernameStatus.type === 'loading' ? 'not-allowed' : 'pointer',
                                        textAlign: 'left',
                                        transition: 'background 0.2s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        if (usernameStatus.type !== 'loading') {
                                          e.currentTarget.style.background = 'rgba(52, 225, 255, 0.15)';
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = link.platform === platform.value ? 'rgba(52, 225, 255, 0.2)' : 'transparent';
                                      }}
                                    >
                                      {getPlatformIcon(platform.value)}
                                      <span>{platform.label}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            <input
                              type="url"
                              value={link.url}
                              onChange={(e) => handleSocialLinkChange(index, 'url', e.target.value)}
                              placeholder="https://..."
                              disabled={usernameStatus.type === 'loading'}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1px solid rgba(52, 225, 255, 0.3)',
                                background: 'rgba(2, 7, 10, 0.6)',
                                color: 'var(--ink)',
                                fontSize: '13px',
                                flex: '1 1 auto',
                                minWidth: 0
                              }}
                            />
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--muted)', cursor: usernameStatus.type === 'loading' ? 'default' : 'pointer', flexShrink: 0 }}>
                              <input
                                type="checkbox"
                                checked={link.featured || false}
                                onChange={(e) => { if (e.target.checked && atFeaturedMax) return; handleSocialLinkChange(index, 'featured', e.target.checked); }}
                                disabled={usernameStatus.type === 'loading'}
                                style={{ margin: 0 }}
                              />
                              <span>Show on profile card{atFeaturedMax ? ' (max reached)' : ''}</span>
                            </label>
                            {socialLinks.length > 1 || link.url ? (
                              <button
                                type="button"
                                aria-label="Remove social link"
                                title="Remove link"
                                disabled={usernameStatus.type === 'loading'}
                                onClick={() => {
                                  setSocialLinks((prev) => {
                                    const next = prev.filter((_, i) => i !== index);
                                    return next.length > 0 ? next : [{ platform: 'github', url: '', featured: false }];
                                  });
                                }}
                                style={{
                                  width: '26px',
                                  height: '26px',
                                  padding: 0,
                                  borderRadius: '6px',
                                  border: '1px solid rgba(255, 107, 107, 0.35)',
                                  background: 'rgba(255, 107, 107, 0.08)',
                                  color: '#ff9b9b',
                                  fontSize: '14px',
                                  lineHeight: 1,
                                  cursor: 'pointer',
                                  flexShrink: 0,
                                }}
                              >
                                ×
                              </button>
                            ) : null}
                          </div>
                          );
                        })}
                        {socialLinks.length < ALL_SOCIAL_PLATFORMS.length ? (
                          <button
                            type="button"
                            disabled={usernameStatus.type === 'loading'}
                            onClick={() => {
                              setSocialLinks((prev) => {
                                const used = new Set(prev.map((l) => l.platform));
                                const nextPlatform = ALL_SOCIAL_PLATFORMS.find((p) => !used.has(p)) || 'github';
                                return [...prev, { platform: nextPlatform, url: '', featured: false }];
                              });
                            }}
                            style={{
                              alignSelf: 'flex-start',
                              marginTop: '4px',
                              padding: '5px 10px',
                              borderRadius: '999px',
                              border: '1px dashed rgba(52, 225, 255, 0.45)',
                              background: 'rgba(52, 225, 255, 0.08)',
                              color: 'var(--accent, #34e1ff)',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            + Add link
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                  {!isEditingSocials ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingSocials(true);
                      setIsEditingUsername(false);
                      setIsEditingExtras(false);
                      setNewUsername(user.username);
                      setSelectedColorIndex(user.preferred_username_color_index ?? null);
                      setUsernameStatus({ type: 'idle', message: null });
                      setColorStatus({ type: 'idle', message: null });
                    }}
                    disabled={isEditingSocials}
                    title="Update your external frequency links"
                    style={{
                      borderRadius: '999px',
                      border: 'none',
                      background: 'linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9))',
                      color: '#001018',
                      cursor: isEditingSocials ? 'default' : 'pointer',
                      fontSize: '12px',
                      transition: 'all 0.2s ease',
                      fontWeight: '600',
                      padding: '2px 10px',
                      lineHeight: '1.2',
                      opacity: isEditingSocials ? 0.6 : 1,
                      justifySelf: 'end',
                      boxShadow: '0 0 12px rgba(52, 225, 255, 0.3)'
                    }}
                    onMouseEnter={(e) => {
                      if (!isEditingSocials) {
                        e.currentTarget.style.transform = 'translateY(-1px) scale(1.02)';
                        e.currentTarget.style.boxShadow = '0 0 18px rgba(255, 52, 245, 0.45)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isEditingSocials) {
                        e.currentTarget.style.transform = 'none';
                        e.currentTarget.style.boxShadow = '0 0 12px rgba(52, 225, 255, 0.3)';
                      }
                    }}
                  >
                    Edit Socials
                  </button>
                  ) : null}
                </div>
                {isEditingSocials && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%', marginTop: '8px' }}>
                    <button type="button" onClick={handleSaveSocials} disabled={usernameStatus.type === 'loading'} style={{ fontSize: '12px', padding: '6px 12px', flex: '1 1 auto', background: 'var(--accent)', border: 'none', borderRadius: '6px', color: 'var(--bg)', cursor: usernameStatus.type === 'loading' ? 'not-allowed' : 'pointer', opacity: usernameStatus.type === 'loading' ? 0.6 : 1, whiteSpace: 'nowrap' }}>{usernameStatus.type === 'loading' ? 'Saving…' : 'Save'}</button>
                    <button type="button" onClick={handleCancelSocials} disabled={usernameStatus.type === 'loading'} style={{ fontSize: '12px', padding: '6px 12px', flex: '1 1 auto', background: 'transparent', border: '1px solid rgba(52, 225, 255, 0.3)', borderRadius: '6px', color: 'var(--muted)', cursor: usernameStatus.type === 'loading' ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>Cancel</button>
                  </div>
                )}
                {usernameStatus.message && editProfileSubTab === 'socials' && <div style={{ fontSize: '12px', color: (usernameStatus.type === 'error') ? '#ff6b6b' : (usernameStatus.type === 'success') ? '#00f5a0' : 'var(--muted)' }}>{usernameStatus.message}</div>}
                </div>
              )}

              {editProfileSubTab === 'gallery' && (
                <div className="account-edit-panel">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                    <h2 className="section-title" style={{ margin: 0, marginBottom: 0 }}>Gallery</h2>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={defaultProfileTab === 'gallery'} onChange={(e) => handleDefaultTabChange(e.target.checked ? 'gallery' : 'none')} disabled={defaultTabSaving} style={{ margin: 0 }} />
                      <span>Show expanded on your public profile by default</span>
                    </label>
                  </div>
                  <p className="muted" style={{ fontSize: '13px', marginBottom: '4px' }}>Upload images for the Gallery tab (max {GALLERY_MAX}). You can set one as your cover photo.</p>
                  <form onSubmit={handleGalleryUpload} style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                        <span style={{ color: '#F5FFB7', fontSize: '13px' }}>Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          required
                          disabled={galleryEntries.length >= GALLERY_MAX}
                          style={{ padding: '6px', borderRadius: '6px', border: '1px solid rgba(52, 225, 255, 0.3)', background: 'rgba(2, 7, 10, 0.6)', color: 'var(--ink)', fontSize: '13px' }}
                        />
                      </label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                        <span style={{ color: '#F5FFB7', fontSize: '13px' }}>Caption (optional)</span>
                        <input
                          type="text"
                          name="caption"
                          placeholder="Caption"
                          maxLength={500}
                          style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(52, 225, 255, 0.3)', background: 'rgba(2, 7, 10, 0.6)', color: 'var(--ink)', fontSize: '13px', minWidth: '140px' }}
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={galleryUploading || galleryEntries.length >= GALLERY_MAX}
                        style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: 'var(--bg)', fontSize: '13px', fontWeight: '600', cursor: galleryUploading || galleryEntries.length >= GALLERY_MAX ? 'not-allowed' : 'pointer', opacity: galleryUploading || galleryEntries.length >= GALLERY_MAX ? 0.7 : 1 }}
                      >
                        {galleryUploading ? 'Uploading…' : galleryEntries.length >= GALLERY_MAX ? 'Max 10' : 'Upload'}
                      </button>
                    </div>
                    {galleryUploadError && <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#ff6b6b' }}>{galleryUploadError}</p>}
                  </form>
                  {displayedGalleryEntries.length > 0 ? (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${GALLERY_COLS}, 1fr)`, gap: '12px', maxWidth: '100%' }}>
                        {displayedGalleryEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="account-gallery-item"
                            style={{
                              position: 'relative',
                              borderRadius: '10px',
                              overflow: 'hidden',
                              border: '1px solid rgba(52, 225, 255, 0.2)',
                              background: 'rgba(2, 7, 10, 0.35)',
                              aspectRatio: '1',
                              minWidth: 0,
                            }}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleGalleryDelete(entry.id);
                              }}
                              disabled={galleryDeletingId === entry.id}
                              className="account-gallery-delete"
                              aria-label="Delete image"
                              style={{
                                position: 'absolute',
                                top: '6px',
                                right: '6px',
                                width: '20px',
                                height: '20px',
                                borderRadius: '999px',
                                border: 'none',
                                background: 'rgba(255, 107, 0, 0.2)',
                                color: '#ff6b6b',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '14px',
                                cursor: galleryDeletingId === entry.id ? 'not-allowed' : 'pointer',
                                zIndex: 2,
                                transition: 'opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease',
                                boxShadow: '0 0 8px rgba(255, 82, 82, 0.6)',
                              }}
                              onMouseEnter={(e) => {
                                if (galleryDeletingId !== entry.id) {
                                  e.currentTarget.style.transform = 'scale(1.1)';
                                  e.currentTarget.style.boxShadow = '0 0 16px rgba(255, 82, 82, 0.8)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (galleryDeletingId !== entry.id) {
                                  e.currentTarget.style.transform = 'scale(1)';
                                  e.currentTarget.style.boxShadow = '0 0 8px rgba(255, 82, 82, 0.6)';
                                }
                              }}
                            >
                              {galleryDeletingId === entry.id ? '…' : '×'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setGalleryModalEntry(entry)}
                              style={{ width: '100%', height: '100%', padding: 0, border: 'none', background: 'none', cursor: 'pointer', display: 'block', lineHeight: 0 }}
                              aria-label="View full size"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={`/api/media/${entry.image_key}`} alt={entry.caption || 'Gallery'} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            </button>
                            <div style={{ padding: '6px 8px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                              {entry.is_cover && <span style={{ fontSize: '11px', color: 'var(--accent)', fontWeight: '600' }}>Cover</span>}
                              <button
                                type="button"
                                onClick={() => handleGallerySetCover(entry.id)}
                                disabled={entry.is_cover || galleryCoverId === entry.id || (coverFeedbackType === 'loading' && galleryCoverId === entry.id)}
                                style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(52, 225, 255, 0.3)', background: 'transparent', color: 'var(--muted)', cursor: entry.is_cover || galleryCoverId || (coverFeedbackType === 'loading' && galleryCoverId === entry.id) ? 'not-allowed' : 'pointer' }}
                              >
                                {entry.is_cover ? 'Cover photo' : (coverFeedbackType === 'loading' && galleryCoverId === entry.id) ? 'Setting…' : (coverFeedbackType === 'success' && galleryCoverId === entry.id) ? 'Cover photo set!' : (coverFeedbackType === 'error' && galleryCoverId === entry.id) ? 'Failed!' : 'Set cover'}
                              </button>
                              {coverFeedbackMessage && coverFeedbackType !== 'idle' && galleryCoverId === entry.id && (
                                <span style={{ fontSize: '11px', color: coverFeedbackType === 'error' ? '#ff6b6b' : '#00f5a0', marginLeft: '8px' }}>
                                  {coverFeedbackMessage}
                                </span>
                              )}
                            </div>
                            {entry.caption && <p style={{ margin: 0, padding: '4px 8px', fontSize: '11px', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.caption}</p>}
                          </div>
                        ))}
                      </div>
                      {galleryModalEntry ? (
                        <CreatePostModal
                          isOpen={Boolean(galleryModalEntry)}
                          onClose={() => setGalleryModalEntry(null)}
                          title="Gallery image"
                          className="account-gallery-modal"
                          maxWidth="920px"
                          maxHeight="92vh"
                          confirmOnUnsavedChanges={false}
                        >
                          <div
                            style={{
                              width: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '12px',
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/media/${galleryModalEntry.image_key}`}
                              alt={galleryModalEntry.caption || 'Gallery'}
                              style={{
                                maxWidth: '100%',
                                maxHeight: 'calc(100vh - 300px)',
                                objectFit: 'contain',
                                display: 'block',
                                borderRadius: '8px',
                              }}
                            />
                            {galleryModalEntry.caption ? <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14px', textAlign: 'center' }}>{galleryModalEntry.caption}</p> : null}
                            <div
                              style={{
                                width: '100%',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                                alignItems: 'center',
                                background: 'rgba(2, 7, 10, 0.75)',
                                borderRadius: '12px',
                                padding: '10px 12px',
                                boxShadow: '0 0 16px rgba(2, 7, 10, 0.6)',
                                backdropFilter: 'blur(6px)',
                              }}
                            >
                              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                {coverFeedbackMessage ? (
                                  <span style={{ fontSize: '12px', color: coverFeedbackType === 'error' ? '#ff6b6b' : '#00f5a0', marginBottom: '6px' }}>
                                    {coverFeedbackMessage}
                                  </span>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleGallerySetCover(galleryModalEntry.id);
                                    setGalleryModalEntry((prev) => (prev ? { ...prev, is_cover: true } : prev));
                                  }}
                                  disabled={galleryModalEntry.is_cover || galleryCoverId === galleryModalEntry.id || coverFeedbackType === 'loading'}
                                  style={{
                                    padding: '8px 14px',
                                    borderRadius: '10px',
                                    border: '1px solid rgba(52, 225, 255, 0.45)',
                                    background: 'rgba(52, 225, 255, 0.16)',
                                    color: 'var(--accent)',
                                    fontSize: '12px',
                                    cursor: galleryModalEntry.is_cover || galleryCoverId === galleryModalEntry.id || coverFeedbackType === 'loading' ? 'not-allowed' : 'pointer',
                                    boxShadow: '0 0 10px rgba(52, 225, 255, 0.2)',
                                  }}
                                >
                                  {galleryModalEntry.is_cover ? 'Cover photo' : coverFeedbackType === 'loading' ? 'Setting…' : 'Set as cover'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleGalleryDelete(galleryModalEntry.id);
                                    setGalleryModalEntry(null);
                                  }}
                                  disabled={galleryDeletingId === galleryModalEntry.id}
                                  style={{
                                    padding: '8px 14px',
                                    borderRadius: '10px',
                                    border: '1px solid rgba(255, 107, 0, 0.45)',
                                    background: 'rgba(255, 107, 0, 0.16)',
                                    color: '#ff8a8a',
                                    fontSize: '12px',
                                    cursor: galleryDeletingId === galleryModalEntry.id ? 'not-allowed' : 'pointer',
                                    boxShadow: '0 0 10px rgba(255, 107, 0, 0.2)',
                                  }}
                                >
                                  {galleryDeletingId === galleryModalEntry.id ? 'Deleting…' : 'Delete photo'}
                                </button>
                              </div>
                              {coverFeedbackMessage ? (
                                <p style={{ margin: 0, fontSize: '12px', color: coverFeedbackType === 'error' ? '#ff6b6b' : '#00f5a0', textAlign: 'center' }}>
                                  {coverFeedbackMessage}
                                </p>
                              ) : null}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'center' }}>
                                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Cover mode:</span>
                                {[
                                  { id: 'cover', label: 'Fill' },
                                  { id: 'contain', label: 'Fit' },
                                  { id: 'stretch', label: 'Stretch' },
                                ].map((mode) => {
                                  const isActive = profileCoverMode === mode.id;
                                  return (
                                    <button
                                      key={mode.id}
                                      type="button"
                                      onClick={() => handleCoverModeChange(mode.id)}
                                      disabled={coverModeSaving}
                                      style={{
                                        padding: '6px 10px',
                                        borderRadius: '999px',
                                        border: `1px solid ${isActive ? 'rgba(52, 225, 255, 0.6)' : 'rgba(52, 225, 255, 0.25)'}`,
                                        background: isActive ? 'rgba(52, 225, 255, 0.18)' : 'transparent',
                                        color: isActive ? 'var(--accent)' : 'var(--muted)',
                                        fontSize: '11px',
                                        cursor: coverModeSaving ? 'not-allowed' : 'pointer',
                                      }}
                                    >
                                      {mode.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </CreatePostModal>
                      ) : null}
                    </>
                  ) : (
                    <div className="muted" style={{ padding: '12px' }}>No images yet. Upload one above.</div>
                  )}
                </div>
              )}

              {editProfileSubTab === 'guestbook' && (
                <div className="account-edit-panel">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                    <h2 className="section-title" style={{ margin: 0, marginBottom: 0 }}>Notes</h2>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={defaultProfileTab === 'guestbook'} onChange={(e) => handleDefaultTabChange(e.target.checked ? 'guestbook' : 'none')} disabled={defaultTabSaving} style={{ margin: 0 }} />
                      <span>Show expanded on your public profile by default</span>
                    </label>
                  </div>
                  <p className="muted" style={{ fontSize: '13px', marginBottom: '2px', marginTop: '2px' }}>Messages from visitors appear in the Notes tab on your profile. You can delete any message here.</p>
                  {guestbookEntries.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {guestbookEntries.map((entry) => (
                        <div
                          key={entry.id}
                          style={{
                            position: 'relative',
                            padding: '10px 14px 10px 14px',
                            paddingRight: '56px',
                            borderRadius: '10px',
                            border: '1px solid rgba(52, 225, 255, 0.15)',
                            background: 'rgba(2, 7, 10, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                            alignItems: 'flex-start',
                          }}
                        >
                          <button
                            type="button"
                            className="account-notes-delete-btn"
                            onClick={() => handleGuestbookDelete(entry.id)}
                            disabled={guestbookDeletingId === entry.id}
                            style={{
                              position: 'absolute',
                              top: '8px',
                              right: '8px',
                              flexShrink: 0,
                              width: 'max-content',
                              maxWidth: '56px',
                              minWidth: 'auto',
                              boxSizing: 'border-box',
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              border: '1px solid rgba(255, 107, 0, 0.4)',
                              background: 'rgba(255, 107, 0, 0.1)',
                              color: '#ff6b6b',
                              cursor: guestbookDeletingId === entry.id ? 'not-allowed' : 'pointer',
                              opacity: guestbookDeletingId === entry.id ? 0.6 : 1,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {guestbookDeletingId === entry.id ? '…' : 'Delete'}
                          </button>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
                            <span style={{ fontWeight: '600', fontSize: '14px' }}>{entry.author_username}</span>
                            <span className="muted" style={{ fontSize: '12px' }} suppressHydrationWarning>{formatDateTime(entry.created_at)}</span>
                          </div>
                          <p style={{ margin: 0, fontSize: '14px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{entry.content}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="muted" style={{ padding: '12px' }}>No messages yet. Visitors can leave a message on your profile&apos;s Notes tab.</div>
                  )}
                </div>
              )}

              {editProfileSubTab === 'stats' && (
                <div className="account-edit-panel">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                    <h2 className="section-title" style={{ margin: 0 }}>Stats</h2>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={defaultProfileTab === 'stats'} onChange={(e) => handleDefaultTabChange(e.target.checked ? 'stats' : 'none')} disabled={defaultTabSaving} style={{ margin: 0 }} />
                      <span>Show expanded on your public profile by default</span>
                    </label>
                  </div>
                  {stats ? (
                    <div className="profile-stats-block profile-stats-block--grid" style={{ marginTop: '4px' }}>
                      <div className="profile-stats-grid">
                        <span className="profile-stat">
                          <span className="profile-stat-label">Portal entry</span>
                          <span className="profile-stat-value date-only-mobile">{formatDate(stats.joinDate)}</span>
                          <span className="profile-stat-value date-with-time-desktop">{formatDateTime(stats.joinDate)}</span>
                        </span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor(stats.threadCount ?? 0), fontWeight: '600' }}>{stats.threadCount ?? 0}</span><span className="profile-stat-label">threads started</span></span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor(stats.replyCount ?? 0), fontWeight: '600' }}>{stats.replyCount ?? 0}</span><span className="profile-stat-label">replies contributed</span></span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor((stats.threadCount ?? 0) + (stats.replyCount ?? 0)), fontWeight: '600' }}>{(stats.threadCount ?? 0) + (stats.replyCount ?? 0)}</span><span className="profile-stat-label">total contribution (post contributions)</span></span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor(stats.profileViews ?? 0), fontWeight: '600' }}>{stats.profileViews ?? 0}</span><span className="profile-stat-label">profile visits</span></span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor(stats.timeSpentMinutes ?? 0), fontWeight: '600' }}>{stats.timeSpentMinutes ?? 0}</span><span className="profile-stat-label">minutes spent on the website</span></span>
                        <span className="profile-stat"><span className="profile-stat-value" style={{ color: getRarityColor(stats.avatarEditMinutes ?? 0), fontWeight: '600' }}>{stats.avatarEditMinutes ?? 0}</span><span className="profile-stat-label">minutes editing your avatar</span></span>
                      </div>
                    </div>
                  ) : (
                    <div className="muted" style={{ padding: '12px' }}>No stats available.</div>
                  )}
                </div>
              )}

              {editProfileSubTab === 'activity' && (
                <div className="account-edit-panel">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
                    <h2 className="section-title" style={{ margin: 0 }}>Recent activity</h2>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={defaultProfileTab === 'activity'} onChange={(e) => handleDefaultTabChange(e.target.checked ? 'activity' : 'none')} disabled={defaultTabSaving} style={{ margin: 0 }} />
                      <span>Show expanded on your public profile by default</span>
                    </label>
                  </div>
                  {activityItems.length > 0 ? (
                    <div className={`profile-activity-list${activityItems.length >= 5 ? ' profile-activity-list--scrollable' : ''}`} style={{ marginTop: '4px' }}>
                      {activityItems.map(item => (
                        <a key={item.key} href={item.href} className="profile-activity-item">
                          {item.type === 'thread' ? (
                            <>
                              <span className="activity-label">Posted</span>
                              <span className="activity-title" title={item.title}>{item.title}</span>
                              <span className="activity-label">in</span>
                              <span className="activity-section">{item.section}</span>
                              <span className="activity-label">at</span>
                              <span className="activity-meta">{item.timeStr}</span>
                            </>
                          ) : (
                            <>
                              <span className="activity-label">Replied to</span>
                              <span className="activity-title" title={item.title}>{item.title}</span>
                              {item.section ? (
                                <>
                                  <span className="activity-label">in</span>
                                  <span className="activity-section">{item.section}</span>
                                </>
                              ) : null}
                              <span className="activity-label">at</span>
                              <span className="activity-meta">{item.timeStr}</span>
                            </>
                          )}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className="muted" style={{ padding: '12px' }}>No recent activity yet.</div>
                  )}
                </div>
              )}

            </div>
            )}
          </div>
        </div>
      )}
      </section>
      <dialog
        ref={avatarLeaveDialogRef}
        className="errl-leave-dialog"
        aria-labelledby="errl-avatar-leave-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          handleAvatarStay();
        }}
      >
        <h3 id="errl-avatar-leave-dialog-title" className="errl-leave-dialog__title">
          Unsaved avatar changes
        </h3>
        <p className="errl-leave-dialog__body">
          {avatarPendingExit?.kind === 'closeEditor'
            ? 'You have unsaved edits in the avatar editor. Save before closing, or your changes will be lost.'
            : 'You have unsaved avatar changes. Save before leaving, or your changes will be lost.'}
        </p>
        {avatarLeaveError ? (
          <div className="errl-studio-notice is-error" role="alert">
            {avatarLeaveError}
          </div>
        ) : null}
        <div className="errl-leave-dialog__actions">
          <button
            type="button"
            className="errl-studio-reset-btn"
            onClick={handleAvatarStay}
            disabled={avatarLeaveBusy}
          >
            Stay
          </button>
          <button
            type="button"
            className="errl-studio-reset-btn errl-studio-reset-btn--danger"
            onClick={handleAvatarDiscardAndLeave}
            disabled={avatarLeaveBusy}
          >
            {avatarPendingExit?.kind === 'closeEditor' ? 'Discard & close' : 'Discard & leave'}
          </button>
          <button
            type="button"
            className="errl-studio-save-btn"
            onClick={handleAvatarSaveAndLeave}
            disabled={avatarLeaveBusy}
          >
            {avatarLeaveBusy
              ? 'Saving…'
              : avatarPendingExit?.kind === 'closeEditor'
                ? 'Save & close'
                : 'Save & leave'}
          </button>
        </div>
      </dialog>
      <style jsx global>{`
        .account-basic-select {
          width: auto;
          min-height: auto;
          appearance: auto;
          background: transparent;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 4px;
          padding: 4px 8px;
          font: inherit;
          color: inherit;
          cursor: pointer;
          box-shadow: none;
        }
        .account-basic-select:focus-visible {
          outline: none;
          border-color: rgba(52, 225, 255, 0.8);
        }
        .account-basic-select option {
          background: var(--card);
          color: inherit;
        }
      `}</style>
    </>
  );
}
