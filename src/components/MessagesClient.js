'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Username from './Username';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import CreatePostModal from './CreatePostModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import MentionableTextarea from './MentionableTextarea';
import FormattedDate from './FormattedDate';
import { renderMarkdown } from '../lib/markdown';
import { roleDisplayLabel, roleDisplayPluralLabel } from '../lib/roles';

const MOBILE_BREAKPOINT = 720;
const ONLINE_WINDOW_MS = 10 * 60 * 1000;

function truncate(str, max = 56) {
  if (!str) return '';
  const s = String(str).replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : s.slice(0, max - 1) + '…';
}

function isRecentlyActive(lastSeen) {
  const ts = Number(lastSeen || 0);
  if (!ts) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}

function applyFormatting(textareaRef, setBody, before, after = '') {
  if (!textareaRef?.current) return;
  const ta = textareaRef.current;
  const start = ta.selectionStart || 0;
  const end = ta.selectionEnd || 0;
  const value = ta.value;
  const selected = value.slice(start, end);
  const nextValue = value.slice(0, start) + before + selected + after + value.slice(end);
  const cursor = start + before.length + selected.length + after.length;
  setBody(nextValue);
  setTimeout(() => {
    ta.focus();
    ta.setSelectionRange(cursor, cursor);
  }, 0);
}

function MemberAvatar({ avatarKey, avatarUrl, size = 34, alt = 'Member avatar', isGroup = false }) {
  if (isGroup) {
    return (
      <span
        className="messages-avatar messages-avatar--group"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg width={Math.round(size * 0.52)} height={Math.round(size * 0.52)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </span>
    );
  }
  const src = avatarUrl || (avatarKey ? `/api/media/${avatarKey}` : null);
  return (
    <span className="messages-avatar" style={{ width: size, height: size }}>
      {src ? (
        <AvatarImage
          src={src}
          alt={alt}
          size={size}
          style={{ width: size, height: size, borderRadius: '999px', objectFit: 'cover' }}
        />
      ) : (
        <ErrlFaceSvg size={Math.round(size * 0.78)} />
      )}
    </span>
  );
}

function MemberPicker({
  members,
  recentIds,
  loading,
  selectedUsers,
  onToggleUser,
  excludeIds = new Set(),
  placeholder = 'Filter members by name or role...'
}) {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (members || []).filter((m) => {
      if (excludeIds.has(m.id)) return false;
      if (!q) return true;
      const roleLabel = roleDisplayLabel(m.role).toLowerCase();
      return (
        m.username.toLowerCase().includes(q) ||
        roleLabel.includes(q) ||
        String(m.role || '').toLowerCase().includes(q)
      );
    });
  }, [members, filter, excludeIds]);

  const recentSet = useMemo(() => new Set(recentIds || []), [recentIds]);
  const selectedSet = useMemo(() => new Set((selectedUsers || []).map((u) => u.id)), [selectedUsers]);

  const recentList = useMemo(
    () => (filter.trim() ? [] : filtered.filter((m) => recentSet.has(m.id))),
    [filtered, recentSet, filter]
  );
  const directoryList = useMemo(
    () => (filter.trim() ? filtered : filtered.filter((m) => !recentSet.has(m.id))),
    [filtered, recentSet, filter]
  );

  const renderRow = (m) => {
    const isSelected = selectedSet.has(m.id);
    const active = isRecentlyActive(m.last_seen);
    return (
      <button
        key={m.id}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={() => onToggleUser(m)}
        className={`messages-member-row${isSelected ? ' is-selected' : ''}`}
      >
        <span className="messages-member-row__avatar-wrap">
          <MemberAvatar avatarKey={m.avatar_key} avatarUrl={m.avatarUrl} size={32} alt={m.username} />
          {active ? <span className="messages-presence-dot" title="Active recently" /> : null}
        </span>
        <span className="messages-member-row__info">
          <span className="messages-member-row__name">
            <Username name={m.username} preferredColorIndex={m.preferred_username_color_index} href={false} />
          </span>
          <span className="messages-member-row__meta">
            <span className="messages-role-pill">{roleDisplayLabel(m.role)}</span>
            {m.profile_mood_emoji ? <span aria-hidden="true">{m.profile_mood_emoji}</span> : null}
            {m.last_seen ? (
              <span className="muted">{active ? 'Active now' : <FormattedDate timestamp={m.last_seen} mode="relative" />}</span>
            ) : null}
          </span>
        </span>
        <span className="messages-member-row__check" aria-hidden="true">
          {isSelected ? '✓' : '+'}
        </span>
      </button>
    );
  };

  return (
    <div className="messages-member-picker">
      <input
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="messages-member-picker__search"
        aria-label="Filter members"
      />
      <div className="messages-member-picker__list" role="listbox" aria-multiselectable="true" aria-label="Forum members">
        {loading ? (
          <div className="messages-member-picker__empty">Loading members...</div>
        ) : filtered.length === 0 ? (
          <div className="messages-member-picker__empty">No members match your filter.</div>
        ) : (
          <>
            {recentList.length > 0 && (
              <div className="messages-member-group">
                <div className="messages-member-group__label">Recent</div>
                {recentList.map(renderRow)}
              </div>
            )}
            {directoryList.length > 0 && (
              <div className="messages-member-group">
                <div className="messages-member-group__label">
                  {recentList.length > 0 ? 'All members' : `Members (${directoryList.length})`}
                </div>
                {directoryList.map(renderRow)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function notifyHeaderBadges() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('errl:messages-updated'));
    window.dispatchEvent(new Event('errl:notifications-updated'));
  }
}

export default function MessagesClient({ user, isAdmin }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialConversationId = searchParams?.get('conversation') || searchParams?.get('id') || null;
  const toUsernameParam = searchParams?.get('to') || null;

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(initialConversationId);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);

  // Inbox filtering
  const [inboxQuery, setInboxQuery] = useState('');
  const [inboxFilter, setInboxFilter] = useState('all'); // 'all' | 'unread'

  // Separate composer states (fix shared draft bug!)
  const [replyBody, setReplyBody] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [broadcastRole, setBroadcastRole] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [composeOpen, setComposeOpen] = useState(false);

  // Member directory cache
  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [recentIds, setRecentIds] = useState([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  // Message editing
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingBody, setEditingBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Group management drawer/modal
  const [groupSettingsOpen, setGroupSettingsOpen] = useState(false);
  const [groupSubjectDraft, setGroupSubjectDraft] = useState('');
  const [groupAddUsers, setGroupAddUsers] = useState([]);
  const [savingGroup, setSavingGroup] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [composeError, setComposeError] = useState(null);
  const [mobileView, setMobileView] = useState('list');
  const [isMobile, setIsMobile] = useState(false);

  const messagesEndRef = useRef(null);
  const replyBodyRef = useRef(null);
  const composeBodyRef = useRef(null);
  const handledToRef = useRef(null);
  const shouldScrollToBottomRef = useRef(true);

  useEffect(() => {
    const check = () => setIsMobile(typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const loadDirectory = useCallback(async () => {
    if (!user) return;
    setLoadingDirectory(true);
    try {
      const res = await fetch('/api/messages/users?list=all', { cache: 'no-store' });
      const data = await res.json();
      setDirectoryUsers(Array.isArray(data.users) ? data.users : []);
      setRecentIds(Array.isArray(data.recentIds) ? data.recentIds : []);
    } catch {
      setDirectoryUsers([]);
      setRecentIds([]);
    } finally {
      setLoadingDirectory(false);
    }
  }, [user]);

  const fetchConversations = useCallback(async ({ silent = false } = {}) => {
    if (!user) return [];
    try {
      const res = await fetch('/api/messages/conversations', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load conversations');
      const data = await res.json();
      const list = Array.isArray(data.conversations) ? data.conversations : [];
      setConversations(list);
      return list;
    } catch (e) {
      if (!silent) setError(e.message);
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  const fetchConversation = useCallback(async (id, { silent = false } = {}) => {
    if (!id) {
      setConversation(null);
      setMessages([]);
      setHasMore(false);
      return;
    }
    if (!silent) setLoadingConv(true);
    try {
      const res = await fetch(`/api/messages/conversations/${id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load conversation');
      const data = await res.json();
      setConversation(data.conversation);
      setMessages((prev) => {
        const next = Array.isArray(data.messages) ? data.messages : [];
        if (silent && prev.length === next.length && prev[prev.length - 1]?.id === next[next.length - 1]?.id && prev[prev.length - 1]?.edited_at === next[next.length - 1]?.edited_at) {
          return prev;
        }
        return next;
      });
      setHasMore(Boolean(data.hasMore));
      if (!silent) {
        shouldScrollToBottomRef.current = true;
      }
      // Clear unread count locally for this conversation and sync header badge
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
      );
      notifyHeaderBadges();
    } catch (e) {
      if (!silent) setError(e.message);
    } finally {
      if (!silent) setLoadingConv(false);
    }
  }, []);

  const handleLoadOlder = async () => {
    if (!conversation?.id || !messages.length || loadingOlder) return;
    setLoadingOlder(true);
    shouldScrollToBottomRef.current = false;
    try {
      const oldestTs = messages[0].created_at;
      const res = await fetch(`/api/messages/conversations/${conversation.id}?before=${oldestTs}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load older messages');
      const data = await res.json();
      const older = Array.isArray(data.messages) ? data.messages : [];
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !seen.has(m.id)), ...prev];
      });
      setHasMore(Boolean(data.hasMore));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId]);

  // Handle /messages?to=<username> deep-link from Profile or UserPopover
  useEffect(() => {
    if (!user || !toUsernameParam || loading) return;
    if (handledToRef.current === toUsernameParam.toLowerCase()) return;
    handledToRef.current = toUsernameParam.toLowerCase();

    const targetNorm = toUsernameParam.trim().toLowerCase();
    const existingDirect = conversations.find(
      (c) =>
        c.type === 'direct' &&
        c.participants?.length === 1 &&
        c.participants[0].username.toLowerCase() === targetNorm
    );
    if (existingDirect) {
      setSelectedId(existingDirect.id);
      if (isMobile) setMobileView('conversation');
      return;
    }

    fetch(`/api/messages/users?username=${encodeURIComponent(toUsernameParam)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.user) {
          setSelectedUsers([data.user]);
          setBroadcastRole('');
          setComposeSubject('');
          setComposeError(null);
          setComposeOpen(true);
          loadDirectory();
          setTimeout(() => composeBodyRef.current?.focus(), 120);
        }
      })
      .catch(() => {});
  }, [user, toUsernameParam, loading, conversations, isMobile, loadDirectory]);

  useEffect(() => {
    if (isMobile) {
      setMobileView(selectedId ? 'conversation' : 'list');
    }
  }, [selectedId, isMobile]);

  useEffect(() => {
    setError(null);
    setEditingMessageId(null);
    setGroupSettingsOpen(false);
    if (selectedId) {
      fetchConversation(selectedId);
    } else {
      setConversation(null);
      setMessages([]);
      setHasMore(false);
    }
  }, [selectedId, fetchConversation]);

  useEffect(() => {
    if (shouldScrollToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Visibility-aware polling (every 12s)
  useEffect(() => {
    if (!user) return undefined;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchConversations({ silent: true });
      if (selectedId) {
        fetchConversation(selectedId, { silent: true });
      }
    }, 12000);
    return () => clearInterval(id);
  }, [user, selectedId, fetchConversations, fetchConversation]);

  // Load directory whenever compose or group settings opens
  useEffect(() => {
    if (composeOpen || groupSettingsOpen) {
      loadDirectory();
    }
  }, [composeOpen, groupSettingsOpen, loadDirectory]);

  const handleSelectConversation = (id) => {
    setSelectedId(id);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.delete('to');
      params.set('conversation', id);
      router.replace(`/messages?${params.toString()}`, { scroll: false });
    }
  };

  const openComposeModal = () => {
    setComposeError(null);
    setBroadcastRole('');
    setComposeOpen(true);
  };

  const toggleComposeUser = (u) => {
    setSelectedUsers((prev) =>
      prev.some((x) => x.id === u.id) ? prev.filter((x) => x.id !== u.id) : [...prev, u]
    );
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault?.();
    const body = String(replyBody).trim();
    if (!body || !conversation || sending) return;
    setSending(true);
    setError(null);
    shouldScrollToBottomRef.current = true;
    try {
      const res = await fetch(`/api/messages/conversations/${conversation.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      setMessages((prev) => [...prev, data.message]);
      setReplyBody('');
      await fetchConversations({ silent: true });
      notifyHeaderBadges();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleComposeSubmit = async (e) => {
    e.preventDefault();
    const body = String(composeBody).trim();
    if (!broadcastRole && selectedUsers.length === 0) {
      setComposeError('Pick at least one member from the list.');
      return;
    }
    if (!body) {
      setComposeError('Write a message before sending.');
      return;
    }
    setSending(true);
    setComposeError(null);
    try {
      const payload = {
        participantIds: selectedUsers.map((u) => u.id),
        body,
        subject: composeSubject.trim() || undefined,
        broadcastRole: broadcastRole || undefined
      };
      const res = await fetch('/api/messages/conversations/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start conversation');

      setComposeOpen(false);
      setComposeBody('');
      setComposeSubject('');
      setSelectedUsers([]);
      setBroadcastRole('');
      await fetchConversations({ silent: true });
      handleSelectConversation(data.conversationId);
      notifyHeaderBadges();
    } catch (err) {
      setComposeError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (messageId) => {
    const nextBody = String(editingBody).trim();
    if (!nextBody || !conversation || savingEdit) return;
    setSavingEdit(true);
    setError(null);
    try {
      const res = await fetch(`/api/messages/conversations/${conversation.id}/messages/${messageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: nextBody })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to edit message');
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, body: data.message.body, edited_at: data.message.edited_at } : m))
      );
      setEditingMessageId(null);
      setEditingBody('');
      fetchConversations({ silent: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMessage = (messageId) => {
    if (!conversation) return;
    setPendingConfirm({
      kind: 'message',
      messageId,
      title: 'Delete message?',
      message: 'Are you sure you want to delete this message? This cannot be undone.',
      confirmLabel: 'Delete',
    });
  };

  const handleLeaveConversation = () => {
    if (!conversation?.id) return;
    setPendingConfirm({
      kind: 'leave',
      title: 'Leave conversation?',
      message: 'You will stop receiving new messages in this conversation.',
      confirmLabel: 'Leave',
    });
  };

  const handleDeleteConversation = () => {
    if (!conversation?.id) return;
    setPendingConfirm({
      kind: 'conversation',
      title: 'Move conversation to Trash?',
      message: 'This conversation will be moved to Trash and hidden from your inbox.',
      confirmLabel: 'Move to Trash',
    });
  };

  const executePendingConfirm = async () => {
    if (!pendingConfirm || !conversation?.id) return;
    setConfirmBusy(true);
    try {
      if (pendingConfirm.kind === 'message') {
        const res = await fetch(`/api/messages/conversations/${conversation.id}/messages/${pendingConfirm.messageId}`, {
          method: 'DELETE'
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to delete message');
        }
        setMessages((prev) => prev.filter((m) => m.id !== pendingConfirm.messageId));
        fetchConversations({ silent: true });
        notifyHeaderBadges();
      } else if (pendingConfirm.kind === 'leave') {
        const res = await fetch(`/api/messages/conversations/${conversation.id}/leave`, { method: 'POST' });
        if (!res.ok) throw new Error('Failed to leave conversation');
        setSelectedId(null);
        setConversation(null);
        setMessages([]);
        await fetchConversations({ silent: true });
        notifyHeaderBadges();
      } else if (pendingConfirm.kind === 'conversation') {
        const res = await fetch(`/api/messages/conversations/${conversation.id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete conversation');
        setSelectedId(null);
        setConversation(null);
        setMessages([]);
        await fetchConversations({ silent: true });
        notifyHeaderBadges();
      }
      setPendingConfirm(null);
    } catch (err) {
      setError(err.message);
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const openGroupSettings = () => {
    if (!conversation || conversation.type !== 'group') return;
    setGroupSubjectDraft(conversation.subject || '');
    setGroupAddUsers([]);
    setGroupSettingsOpen(true);
  };

  const handleSaveGroupSettings = async (e) => {
    e.preventDefault();
    if (!conversation || savingGroup) return;
    setSavingGroup(true);
    try {
      const res = await fetch(`/api/messages/conversations/${conversation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: groupSubjectDraft,
          addParticipantIds: groupAddUsers.map((u) => u.id)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update group');
      setConversation(data.conversation);
      setGroupSettingsOpen(false);
      setGroupAddUsers([]);
      fetchConversations({ silent: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingGroup(false);
    }
  };

  const totalUnreadConversations = useMemo(
    () => conversations.filter((c) => Number(c.unread_count || 0) > 0).length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (inboxFilter === 'unread' && Number(c.unread_count || 0) === 0) return false;
      if (!q) return true;
      const inName = String(c.display_name || '').toLowerCase().includes(q);
      const inPreview = String(c.last_message_preview || '').toLowerCase().includes(q);
      const inParticipants = (c.participants || []).some((p) => String(p.username || '').toLowerCase().includes(q));
      return inName || inPreview || inParticipants;
    });
  }, [conversations, inboxQuery, inboxFilter]);

  const currentParticipantIds = useMemo(
    () => new Set((conversation?.participants || []).map((p) => p.id)),
    [conversation]
  );

  if (!user) {
    return (
      <div className="card" style={{ padding: '24px' }}>
        <h2 className="section-title" style={{ marginTop: 0 }}>Messages</h2>
        <p className="muted">Sign in to browse members and send private messages.</p>
        <Link href="/?mode=login&next=/messages" className="button" style={{ display: 'inline-block', marginTop: 8, textDecoration: 'none' }}>
          Sign in
        </Link>
      </div>
    );
  }

  const showSidebar = !isMobile || mobileView === 'list';
  const showMain = !isMobile || mobileView === 'conversation';
  const directOther = conversation?.type === 'direct'
    ? conversation.participants?.find((p) => p.id !== user.id)
    : null;

  return (
    <div className="card messages-shell">
      <aside className="messages-sidebar" style={{ display: showSidebar ? 'flex' : 'none' }}>
        <div className="messages-sidebar__head">
          <div className="messages-sidebar__title-wrap">
            <h2 className="messages-sidebar__title">Messages</h2>
            {totalUnreadConversations > 0 ? (
              <span className="messages-unread-pill">{totalUnreadConversations}</span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={openComposeModal}
            className="messages-compose-btn"
          >
            + New
          </button>
        </div>

        <div className="messages-sidebar__controls">
          <input
            type="search"
            value={inboxQuery}
            onChange={(e) => setInboxQuery(e.target.value)}
            placeholder="Search inbox..."
            aria-label="Search conversations"
            className="messages-inbox-search"
          />
          <div className="messages-filter-tabs" role="tablist" aria-label="Filter inbox">
            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'all'}
              onClick={() => setInboxFilter('all')}
              className={`messages-filter-tab${inboxFilter === 'all' ? ' is-active' : ''}`}
            >
              All ({conversations.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'unread'}
              onClick={() => setInboxFilter('unread')}
              className={`messages-filter-tab${inboxFilter === 'unread' ? ' is-active' : ''}`}
            >
              Unread{totalUnreadConversations > 0 ? ` (${totalUnreadConversations})` : ''}
            </button>
          </div>
        </div>

        <div className="messages-thread-list">
          {loading ? (
            <p className="muted messages-empty-note">Loading conversations...</p>
          ) : filteredConversations.length === 0 ? (
            <div className="messages-empty-note">
              <p className="muted" style={{ margin: '0 0 10px' }}>
                {conversations.length === 0
                  ? 'No conversations yet.'
                  : inboxFilter === 'unread'
                    ? 'You’re all caught up.'
                    : 'No conversations match your search.'}
              </p>
              {conversations.length === 0 && (
                <button type="button" onClick={openComposeModal} className="messages-compose-btn">
                  Start a conversation
                </button>
              )}
            </div>
          ) : (
            filteredConversations.map((c) => {
              const unread = Number(c.unread_count || 0);
              const isSelected = selectedId === c.id;
              const isGroup = c.type === 'group';
              const lead = !isGroup ? c.participants?.[0] : null;
              const prefix = c.last_message_author_id === user.id ? 'You: ' : isGroup && c.last_message_author ? `${c.last_message_author}: ` : '';

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectConversation(c.id)}
                  className={`messages-thread-item${isSelected ? ' is-selected' : ''}${unread > 0 ? ' is-unread' : ''}`}
                >
                  <span className="messages-thread-item__avatar">
                    <MemberAvatar
                      avatarKey={lead?.avatar_key}
                      avatarUrl={lead?.avatarUrl}
                      size={38}
                      alt={c.display_name || 'Conversation'}
                      isGroup={isGroup}
                    />
                    {!isGroup && lead && isRecentlyActive(lead.last_seen) ? (
                      <span className="messages-presence-dot" title="Active recently" />
                    ) : null}
                  </span>
                  <span className="messages-thread-item__content">
                    <span className="messages-thread-item__top">
                      <span className="messages-thread-item__name">
                        {isGroup ? (
                          <>
                            <span className="messages-group-badge">Group</span>
                            {c.display_name || 'Group chat'}
                          </>
                        ) : lead ? (
                          <Username name={lead.username} preferredColorIndex={lead.preferred_username_color_index} href={false} />
                        ) : (
                          c.display_name || 'Conversation'
                        )}
                      </span>
                      <span className="messages-thread-item__time">
                        <FormattedDate timestamp={c.last_message_at} mode="relative" />
                      </span>
                    </span>
                    <span className="messages-thread-item__bottom">
                      <span className="messages-thread-item__preview">
                        {c.last_message_preview ? `${prefix}${truncate(c.last_message_preview, 44)}` : 'No messages yet'}
                      </span>
                      {unread > 0 ? (
                        <span className="messages-unread-pill messages-unread-pill--sm">{unread > 99 ? '99+' : unread}</span>
                      ) : null}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <div className="messages-main" style={{ display: showMain ? 'flex' : 'none' }}>
        {!selectedId ? (
          <div className="messages-placeholder">
            <div className="messages-placeholder__icon" aria-hidden="true">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3>Your Messages</h3>
            <p className="muted">Select a conversation on the left or pick any member to start chatting.</p>
            <button type="button" onClick={openComposeModal} className="messages-compose-btn">
              + New message
            </button>
          </div>
        ) : loadingConv ? (
          <div className="messages-placeholder"><p className="muted">Loading conversation...</p></div>
        ) : conversation ? (
          <>
            <header className="messages-thread-head">
              <div className="messages-thread-head__left">
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileView('list');
                      setSelectedId(null);
                    }}
                    className="messages-action-btn messages-back-btn"
                    aria-label="Back to inbox"
                    title="Back to inbox"
                  >
                    <span aria-hidden="true">←</span>
                    <span className="messages-back-btn__label">Inbox</span>
                  </button>
                )}
                <MemberAvatar
                  avatarKey={directOther?.avatar_key}
                  avatarUrl={directOther?.avatarUrl}
                  size={isMobile ? 30 : 36}
                  alt={conversation.display_name || 'Conversation'}
                  isGroup={conversation.type === 'group'}
                />
                <div className="messages-thread-head__meta">
                  <h3 className="messages-thread-head__title">
                    {directOther ? (
                      <Link href={`/profile/${encodeURIComponent(directOther.username)}`} className="messages-thread-head__profile-link">
                        <Username name={directOther.username} preferredColorIndex={directOther.preferred_username_color_index} href={false} />
                      </Link>
                    ) : (
                      conversation.display_name || 'Group conversation'
                    )}
                  </h3>
                  <div className="muted messages-thread-head__sub">
                    {conversation.type === 'group'
                      ? `${conversation.participants?.length || 0} members · ${(conversation.participants || []).map((p) => p.username).join(', ')}`
                      : directOther && isRecentlyActive(directOther.last_seen)
                        ? 'Active recently'
                        : directOther
                          ? roleDisplayLabel(directOther.role)
                          : ''}
                  </div>
                </div>
              </div>
              <div className="messages-thread-head__actions">
                {conversation.type === 'group' && (
                  <button type="button" onClick={openGroupSettings} className="messages-action-btn">
                    Group
                  </button>
                )}
                <button type="button" onClick={handleLeaveConversation} className="messages-action-btn">
                  Leave
                </button>
                {isAdmin && (
                  <button type="button" onClick={handleDeleteConversation} className="messages-action-btn messages-action-btn--danger">
                    Delete
                  </button>
                )}
              </div>
            </header>

            <div className="messages-feed">
              {hasMore && (
                <div style={{ textAlign: 'center', marginBottom: 8 }}>
                  <button
                    type="button"
                    onClick={handleLoadOlder}
                    disabled={loadingOlder}
                    className="messages-action-btn"
                  >
                    {loadingOlder ? 'Loading...' : 'Load older messages'}
                  </button>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="messages-empty-note" style={{ marginTop: 24 }}>
                  <p className="muted">No messages in this conversation yet. Say hi below!</p>
                </div>
              ) : (
                messages.map((m) => {
                  const isOwn = m.author_user_id === user.id;
                  const isEditing = editingMessageId === m.id;
                  return (
                    <div key={m.id} className={`messages-bubble-row${isOwn ? ' is-own' : ''}`}>
                      {!isOwn && (
                        <MemberAvatar
                          avatarKey={m.author_avatar_key}
                          avatarUrl={m.author_avatar_url}
                          size={28}
                          alt={m.author_username || 'Member'}
                        />
                      )}
                      <div className={`messages-bubble${isOwn ? ' is-own' : ''}`}>
                        <div className="messages-bubble__meta">
                          <Username name={m.author_username} preferredColorIndex={m.author_color_preference} />
                          <span className="muted">
                            · <FormattedDate timestamp={m.created_at} />
                            {m.edited_at ? ' · edited' : ''}
                          </span>
                          {!isEditing && (isOwn || isAdmin) ? (
                            <span className="messages-bubble__actions">
                              {isOwn && (
                                <button
                                  type="button"
                                  className="messages-inline-action"
                                  onClick={() => {
                                    setEditingMessageId(m.id);
                                    setEditingBody(m.body || '');
                                  }}
                                >
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                className="messages-inline-action messages-inline-action--danger"
                                onClick={() => handleDeleteMessage(m.id)}
                              >
                                Delete
                              </button>
                            </span>
                          ) : null}
                        </div>
                        {isEditing ? (
                          <div className="messages-edit-box">
                            <textarea
                              value={editingBody}
                              onChange={(e) => setEditingBody(e.target.value)}
                              rows={3}
                              className="messages-edit-textarea"
                            />
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
                              <button
                                type="button"
                                className="messages-action-btn"
                                onClick={() => {
                                  setEditingMessageId(null);
                                  setEditingBody('');
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="messages-compose-btn"
                                disabled={savingEdit || !editingBody.trim()}
                                onClick={() => handleSaveEdit(m.id)}
                              >
                                {savingEdit ? 'Saving...' : 'Save'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="dm-message-body"
                            dangerouslySetInnerHTML={{ __html: renderMarkdown(m.body) }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {error ? <p className="messages-error">{error}</p> : null}

            <form
              onSubmit={handleSendMessage}
              className="messages-composer"
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
            >
              <div className="formatting-toolbar messages-toolbar">
                <button type="button" title="Bold" onClick={() => applyFormatting(replyBodyRef, setReplyBody, '**', '**')}>B</button>
                <button type="button" title="Italic" onClick={() => applyFormatting(replyBodyRef, setReplyBody, '*', '*')}>I</button>
                <button type="button" title="Code" onClick={() => applyFormatting(replyBodyRef, setReplyBody, '`', '`')}>`</button>
                <button type="button" title="Link" onClick={() => applyFormatting(replyBodyRef, setReplyBody, '[text](', ')')}>[]</button>
                <span className="muted messages-toolbar__hint">Ctrl/⌘ + Enter to send</span>
              </div>
              <div className="messages-composer__row">
                <MentionableTextarea
                  innerRef={replyBodyRef}
                  value={replyBody}
                  onChange={setReplyBody}
                  placeholder="Write a message... (Markdown supported, @ to mention)"
                  rows={2}
                  className="messages-composer__input"
                />
                <button
                  type="submit"
                  disabled={sending || !replyBody.trim()}
                  className="messages-send-btn"
                >
                  {sending ? 'Sending…' : 'Send'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="messages-placeholder">
            <p className="muted">Conversation not found or you left it.</p>
          </div>
        )}
      </div>

      {/* Compose / New Message Modal */}
      <CreatePostModal
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New message"
        className="messages-compose-modal"
        maxWidth="520px"
        maxHeight="92vh"
        confirmOnUnsavedChanges={false}
      >
        <form onSubmit={handleComposeSubmit} className="stack" style={{ gap: 14 }}>
          {isAdmin && (
            <label className="text-field">
              <div className="muted">Admin: Broadcast to role (optional)</div>
              <select
                value={broadcastRole}
                onChange={(e) => setBroadcastRole(e.target.value)}
              >
                <option value="">-- Select specific members below --</option>
                <option value="all">All active members</option>
                <option value="user">{roleDisplayPluralLabel('user')}</option>
                <option value="drip_nomad">{roleDisplayPluralLabel('drip_nomad')}</option>
                <option value="mod">{roleDisplayPluralLabel('mod')}</option>
                <option value="admin">{roleDisplayPluralLabel('admin')}</option>
              </select>
            </label>
          )}

          {!broadcastRole && (
            <>
              <div className="text-field">
                <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Recipients {selectedUsers.length > 0 ? `(${selectedUsers.length})` : ''}</span>
                  {selectedUsers.length >= 2 && (
                    <span className="messages-group-badge">Group conversation</span>
                  )}
                </div>

                {selectedUsers.length > 0 && (
                  <div className="messages-member-chips">
                    {selectedUsers.map((u) => (
                      <span key={u.id} className="messages-member-chip">
                        <MemberAvatar avatarKey={u.avatar_key} avatarUrl={u.avatarUrl} size={18} alt={u.username} />
                        <span>{u.username}</span>
                        <button
                          type="button"
                          onClick={() => toggleComposeUser(u)}
                          aria-label={`Remove ${u.username}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <MemberPicker
                  members={directoryUsers}
                  recentIds={recentIds}
                  loading={loadingDirectory}
                  selectedUsers={selectedUsers}
                  onToggleUser={toggleComposeUser}
                />
              </div>

              {selectedUsers.length >= 2 && (
                <label className="text-field">
                  <div className="muted">Group name (optional)</div>
                  <input
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="e.g. Weekend hangout, Build team"
                  />
                </label>
              )}
            </>
          )}

          {broadcastRole && (
            <label className="text-field">
              <div className="muted">Subject (optional)</div>
              <input
                type="text"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                placeholder="Announcement subject"
              />
            </label>
          )}

          <label className="text-field">
            <div className="muted">Message</div>
            <div className="formatting-toolbar" style={{ marginBottom: 6 }}>
              <button type="button" title="Bold" onClick={() => applyFormatting(composeBodyRef, setComposeBody, '**', '**')}>B</button>
              <button type="button" title="Italic" onClick={() => applyFormatting(composeBodyRef, setComposeBody, '*', '*')}>I</button>
              <button type="button" title="Code" onClick={() => applyFormatting(composeBodyRef, setComposeBody, '`', '`')}>`</button>
              <button type="button" title="Link" onClick={() => applyFormatting(composeBodyRef, setComposeBody, '[text](', ')')}>[]</button>
            </div>
            <MentionableTextarea
              innerRef={composeBodyRef}
              value={composeBody}
              onChange={setComposeBody}
              placeholder="Write your message... (Markdown supported)"
              rows={3}
              style={{ resize: 'vertical' }}
            />
          </label>

          {composeError ? <p className="messages-error" style={{ margin: 0 }}>{composeError}</p> : null}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setComposeOpen(false)} className="messages-action-btn">
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="messages-send-btn"
            >
              {sending ? 'Sending...' : 'Send message'}
            </button>
          </div>
        </form>
      </CreatePostModal>

      {/* Group Settings Modal */}
      <CreatePostModal
        isOpen={groupSettingsOpen}
        onClose={() => setGroupSettingsOpen(false)}
        title="Group settings"
        className="messages-compose-modal"
        maxWidth="480px"
        maxHeight="88vh"
        confirmOnUnsavedChanges={false}
      >
        <form onSubmit={handleSaveGroupSettings} className="stack" style={{ gap: 14 }}>
          <label className="text-field">
            <div className="muted">Group name</div>
            <input
              type="text"
              value={groupSubjectDraft}
              onChange={(e) => setGroupSubjectDraft(e.target.value)}
              placeholder="Name this group..."
            />
          </label>

          <div className="text-field">
            <div className="muted">Add members {groupAddUsers.length > 0 ? `(${groupAddUsers.length} selected)` : ''}</div>
            <MemberPicker
              members={directoryUsers}
              recentIds={recentIds}
              loading={loadingDirectory}
              selectedUsers={groupAddUsers}
              excludeIds={currentParticipantIds}
              onToggleUser={(u) =>
                setGroupAddUsers((prev) =>
                  prev.some((x) => x.id === u.id) ? prev.filter((x) => x.id !== u.id) : [...prev, u]
                )
              }
              placeholder="Find members to add..."
            />
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setGroupSettingsOpen(false)} className="messages-action-btn">
              Cancel
            </button>
            <button type="submit" disabled={savingGroup} className="messages-send-btn">
              {savingGroup ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </CreatePostModal>

      <DeleteConfirmModal
        isOpen={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={executePendingConfirm}
        title={pendingConfirm?.title || 'Confirm action'}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Delete'}
        busy={confirmBusy}
      />
    </div>
  );
}
