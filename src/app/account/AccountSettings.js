'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useUiPrefs } from '../../components/UiPrefsProvider';
import { useBoomboxPrefs } from '../../components/BoomboxPrefsProvider';
import {
  BORDER_FX_EVENT,
  DEFAULT_BORDER_FX_OPTS,
  DIFFRACTION_PALETTES,
  FORUM_BORDER_FX_KEY,
  FORUM_HEADER_SNAKE_KEY,
  readBorderFxOpts,
  readHeaderSnakeEnabled,
  saveBorderFxOpts,
} from '../../components/ForumBorderFxHost';
import AvatarImage from '../../components/AvatarImage';
import ErrlFaceSvg from '../../components/ErrlFaceSvg';
import Username from '../../components/Username';
import CreatePostModal from '../../components/CreatePostModal';
import { getAvatarUrl } from '../../lib/media';
import { getUsernameColorIndex } from '../../lib/usernameColor';
import {
  NEW_CONTENT_SECTION_KEYS,
  ALL_NEW_CONTENT_KEYS,
  parseNewContentSectionsJson,
  defaultNewContentSections
} from '../../lib/notificationSections';
import {
  ADMIN_EVENT_KEYS,
  ALL_ADMIN_EVENT_KEYS,
  parseAdminEventsJson,
  defaultAdminEvents
} from '../../lib/adminNotificationEvents';
import { isDripNomadUser } from '../../lib/roles';
import {
  FX_INTENSITY_TIERS,
  applyIntensityTier,
} from '../../lib/fxIntensityPresets';
import {
  DEFAULT_BACKDROP_FX,
  THEME_STUDIO_PRESETS,
  detectThemeStudioPreset,
  readBackdropFxPrefs,
  saveBackdropFxPrefs,
} from '../../lib/backdropFxPrefs';
import {
  BOOMBOX_WAVE_EVENT,
  DEFAULT_WAVE_OPTS,
  readBoomboxWavePrefs,
  saveBoomboxWavePrefs,
} from '../../components/boombox/storage';
import {
  AvatarFramePicker,
  BoomboxEqIcon,
  StudioAccordion,
  StudioCheckbox,
  StudioKnob,
  StudioStepSlider,
  ThemeSwatches,
} from '../../components/CompactFxControls';

/* ---------------------------------------------
   UTILITIES
--------------------------------------------- */

function countEnabledTriggers(site) {
  return Object.entries(site || {})
    .filter(([k]) => !['newForumThreads', 'nomadActivity'].includes(k))
    .filter(([, v]) => Boolean(v))
    .length;
}

function countEnabledSections(sections, canUseNomads) {
  return Object.entries(sections || {})
    .filter(([k]) => (k === 'nomads' ? canUseNomads : ALL_NEW_CONTENT_KEYS.includes(k)))
    .filter(([, v]) => Boolean(v))
    .length;
}

function deliverySummary(delivery, hasEmail, hasPhone) {
  const parts = ['In-site'];
  if (delivery.email && hasEmail) parts.push('Email');
  if (delivery.sms && hasPhone) parts.push('SMS');
  return parts.join(' + ');
}

function validateNotificationPrefs({ prefs, hasEmail, hasPhone }) {
  if (prefs.delivery.email && !hasEmail) {
    return { ok: false, message: 'Add an email address before enabling Email notifications.' };
  }
  if (prefs.delivery.sms && !hasPhone) {
    return { ok: false, message: 'Add a phone number before enabling SMS notifications.' };
  }
  return { ok: true };
}

/** Normalize notif prefs for stable dirty comparison (key order can differ after edits). */
function notifPrefsSnapshot(prefs) {
  if (!prefs) return '{}';
  const site = prefs.site && typeof prefs.site === 'object'
    ? Object.keys(prefs.site).sort().map((k) => `${k}:${!!prefs.site[k]}`).join(',')
    : '';
  const sections = prefs.newForumThreadSections && typeof prefs.newForumThreadSections === 'object'
    ? JSON.stringify(Object.keys(prefs.newForumThreadSections).sort().map((k) => ({ k, v: !!prefs.newForumThreadSections[k] })))
    : '{}';
  const delivery = prefs.delivery && typeof prefs.delivery === 'object'
    ? `email:${!!prefs.delivery.email},sms:${!!prefs.delivery.sms}`
    : '';
  const admin = prefs.admin && typeof prefs.admin === 'object'
    ? Object.keys(prefs.admin).sort().map((k) => `${k}:${!!prefs.admin[k]}`).join(',')
    : '';
  const adminEvents = prefs.adminEvents && typeof prefs.adminEvents === 'object'
    ? JSON.stringify(Object.keys(prefs.adminEvents).sort().map((k) => ({ k, v: !!prefs.adminEvents[k] })))
    : '{}';
  return JSON.stringify({ site, sections, delivery, admin, adminEvents });
}

/* ---------------------------------------------
   COMPONENTS
--------------------------------------------- */

function SettingsCard({ title, subtitle, actions, children }) {
  return (
    <div className="card" style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
          <h3 className="section-title" style={{ margin: 0, borderBottom: 'none', fontSize: '18px' }}>{title}</h3>
          {subtitle && <span className="muted" style={{ fontSize: '13px' }}>{subtitle}</span>}
        </div>
        {actions}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Row({ label, description, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '8px 0' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{label}</div>
        {description && <div className="muted" style={{ fontSize: '12px', marginTop: '2px' }}>{description}</div>}
      </div>
      <div style={{ flexShrink: 0 }}>{right}</div>
    </div>
  );
}

function Divider() {
  return <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.1)', margin: '12px 0' }} />;
}

function PrimaryButton(props) {
  return (
    <button
      {...props}
      style={{
        width: '100%',
        borderRadius: '999px',
        padding: '12px 16px',
        fontWeight: 600,
        background: 'linear-gradient(90deg, rgba(52, 225, 255, 0.8), rgba(176, 38, 255, 0.8), rgba(255, 107, 0, 0.8))',
        color: '#000',
        border: 'none',
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        opacity: props.disabled ? 0.5 : 1,
        ...props.style
      }}
    />
  );
}

function SecondaryButton(props) {
  const className = ['secondary-button', props.className].filter(Boolean).join(' ');
  return (
    <button
      {...props}
      type={props.type ?? 'button'}
      className={className}
      style={{
        borderRadius: '999px',
        fontWeight: 600,
        background: 'linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9))',
        border: 'none',
        color: '#001018',
        boxShadow: '0 0 10px rgba(52, 225, 255, 0.35)',
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        opacity: props.disabled ? 0.5 : 1,
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        outline: 'none',
        ...props.style
      }}
    />
  );
}

function EditSheet({ open, title, onClose, children, dirty = false }) {
  const requestClose = () => {
    if (dirty && !window.confirm('You have unsaved changes. Discard them and close?')) {
      return;
    }
    onClose();
  };

  return (
    <CreatePostModal
      isOpen={open}
      onClose={requestClose}
      title={title}
      className="account-edit-modal"
      variant="wide"
      maxWidth="780px"
      maxHeight="90vh"
      confirmOnUnsavedChanges={false}
    >
      {children}
      <style jsx global>{`
        .account-edit-modal {
          border-radius: 24px;
        }
        .notifications-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 12px;
        }
        .notification-card {
          min-height: 0;
        }
        .toggle-line {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 6px 0;
          font-size: 14px;
        }
        .toggle-line input {
          margin: 0;
          width: auto;
          height: auto;
          accent-color: var(--accent);
          appearance: auto;
          cursor: pointer;
          vertical-align: middle;
        }
        .notification-alerts {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 12px;
        }
        .notification-alert {
          padding: 12px 16px;
          border-radius: 14px;
          border: 1px solid rgba(255, 215, 0, 0.5);
          background: rgba(255, 215, 0, 0.12);
          color: #fff7d4;
          font-size: 13px;
          font-weight: 500;
        }
        .collapsible-trigger-errl {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          padding: 10px 14px;
          border-radius: 10px;
          border: 1px solid rgba(52, 225, 255, 0.2);
          background: rgba(52, 225, 255, 0.06);
          color: rgba(255, 255, 255, 0.92);
          font: inherit;
          font-size: 13px;
          cursor: pointer;
          transition: background 0.2s ease, border-color 0.2s ease;
        }
        .collapsible-trigger-errl:hover {
          background: rgba(52, 225, 255, 0.1);
          border-color: rgba(52, 225, 255, 0.3);
        }
        .collapsible-trigger-label {
          flex: 1;
          text-align: left;
          font-weight: 500;
        }
        .collapsible-trigger-chevron {
          flex-shrink: 0;
          font-size: 10px;
          opacity: 0.85;
        }
        .collapsible-trigger-content {
          margin-top: 10px;
        }
        @media (max-width: 640px) {
          .account-edit-modal {
            border-radius: 16px;
          }
        }
      `}</style>
    </CreatePostModal>
  );
}

/* ---------------------------------------------
   EDITORS
--------------------------------------------- */

function ContactEditor({ draft, onChange, saving, onSave }) {
  return (
    <div className="stack" style={{ gap: '16px' }}>
      <label>
        <div className="muted" style={{ marginBottom: '4px' }}>Email</div>
        <input
          value={draft.email}
          onChange={(e) => onChange({ ...draft, email: e.target.value })}
          placeholder="you@example.com"
          style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.05)', color: '#fff' }}
        />
      </label>

      <label>
        <div className="muted" style={{ marginBottom: '4px' }}>Phone</div>
        <input
          value={draft.phone ?? ""}
          onChange={(e) => onChange({ ...draft, phone: e.target.value })}
          placeholder="+15551234567"
          style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.05)', color: '#fff' }}
        />
        <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>Needed for SMS notifications.</div>
      </label>

      <PrimaryButton disabled={saving || !draft.email.trim()} onClick={onSave}>
        {saving ? 'Saving...' : 'Save contact info'}
      </PrimaryButton>
    </div>
  );
}

function PasswordEditor({ draft, onChange, saving, onSave }) {
  const newPwOk = draft.newPassword.length >= 8;
  const oldPwOk = draft.oldPassword.length > 0;

  return (
    <div className="stack" style={{ gap: '16px' }}>
      <label>
        <div className="muted" style={{ marginBottom: '4px' }}>Old password</div>
        <input
          type="password"
          value={draft.oldPassword}
          onChange={(e) => onChange({ ...draft, oldPassword: e.target.value })}
          placeholder="Current password"
          style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.05)', color: '#fff' }}
        />
      </label>

      <label>
        <div className="muted" style={{ marginBottom: '4px' }}>New password</div>
        <input
          type="password"
          value={draft.newPassword}
          onChange={(e) => onChange({ ...draft, newPassword: e.target.value })}
          placeholder="New password (8+ chars)"
          style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.05)', color: '#fff' }}
        />
        {!newPwOk && <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>Minimum 8 characters.</div>}
      </label>

      <PrimaryButton disabled={saving || !oldPwOk || !newPwOk} onClick={onSave}>
        {saving ? 'Updating...' : 'Update password'}
      </PrimaryButton>
    </div>
  );
}

function ToggleLine({ label, checked, onChange, disabled }) {
  return (
    <label className="toggle-line" style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
      <span>{label}</span>
      <input 
        type="checkbox" 
        checked={checked} 
        onChange={(e) => onChange(e.target.checked)} 
        disabled={disabled}
      />
    </label>
  );
}

function CollapsibleSection({ label, expanded, onToggle, children }) {
  return (
    <div style={{ marginTop: '10px' }}>
      <button
        type="button"
        className="collapsible-trigger-errl"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <span className="collapsible-trigger-label">{label}</span>
        <span className="collapsible-trigger-chevron" aria-hidden="true">
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </button>
      {expanded && <div className="collapsible-trigger-content">{children}</div>}
    </div>
  );
}

function NotificationsEditor({ user, draft, setDraft, validation, saving, onSave, dirty = false }) {
  const hasEmail = Boolean(user.email && user.email.trim().length > 0);
  const hasPhone = Boolean(user.phone && user.phone.trim().length > 0);
  const isAdmin = user.role === 'admin';
  const canUseNomadNotifs = isDripNomadUser(user);
  const admin = draft.admin ?? { newUserSignups: false, newForumThreads: false, newForumReplies: false };
  const sectionPrefs = draft.newForumThreadSections || defaultNewContentSections();
  const setSection = (key, value) => setDraft((d) => ({
    ...d,
    newForumThreadSections: { ...(d.newForumThreadSections || defaultNewContentSections()), [key]: value }
  }));
  const [showAdminEvents, setShowAdminEvents] = useState(false);
  const communityKeys = NEW_CONTENT_SECTION_KEYS.community || [];
  const sectionKeysForSections = canUseNomadNotifs
    ? NEW_CONTENT_SECTION_KEYS.sections
    : NEW_CONTENT_SECTION_KEYS.sections.filter(({ key }) => key !== 'nomads');
  const enabledSectionCount = countEnabledSections(sectionPrefs, canUseNomadNotifs);

  return (
    <div className="stack" style={{ gap: '16px' }}>
      <div className="notifications-grid">
        <div className="card notification-card" style={{ padding: '16px', background: 'rgba(0,0,0,0.2)' }}>
          <div style={{ fontWeight: 600, marginBottom: '4px' }}>Direct &amp; important</div>
          <div className="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>On by default so you don&apos;t miss real conversations.</div>
          <Divider />

          <ToggleLine label="Private messages (DMs)" checked={draft.site.privateMessages} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, privateMessages: v } }))
          } />
          <ToggleLine label="Replies to your threads/posts" checked={draft.site.replies} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, replies: v } }))
          } />
          <ToggleLine label="Comments on your posts" checked={draft.site.comments} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, comments: v } }))
          } />
          <ToggleLine label="@Mentions" checked={draft.site.mentions} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, mentions: v } }))
          } />
          <ToggleLine label="Event invites" checked={draft.site.eventInvites} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, eventInvites: v } }))
          } />

          <div style={{ fontWeight: 600, marginTop: '14px', marginBottom: '4px' }}>Activity &amp; social</div>
          <div className="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>Optional alerts — off by default to keep noise low.</div>
          <Divider />

          <ToggleLine label="Likes on your posts" checked={draft.site.likes} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, likes: v } }))
          } />
          <ToggleLine label="Event RSVPs" checked={draft.site.rsvp} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, rsvp: v } }))
          } />
          <ToggleLine label="Project updates" checked={draft.site.projectUpdates} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, projectUpdates: v } }))
          } />
          <ToggleLine label="Conversation updates" checked={draft.site.conversationUpdates} onChange={(v) =>
            setDraft(d => ({ ...d, site: { ...d.site, conversationUpdates: v } }))
          } />
          <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>When someone leaves a conversation or it is deleted.</div>
        </div>

        <div className="card notification-card" style={{ padding: '16px', background: 'rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '4px' }}>
            <div style={{ fontWeight: 600 }}>Section alerts ({enabledSectionCount})</div>
            {enabledSectionCount > 0 && (
              <button
                type="button"
                onClick={() => setDraft((d) => ({ ...d, newForumThreadSections: defaultNewContentSections() }))}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--errl-accent)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                Mute all
              </button>
            )}
          </div>
          <div className="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>
            Synced with the bell icon on each section page and Home card.
          </div>
          <Divider />

          <div className="muted" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Community</div>
          {communityKeys.map(({ key, label }) => (
            <ToggleLine key={key} label={label} checked={!!sectionPrefs[key]} onChange={(v) => setSection(key, v)} />
          ))}

          <div className="muted" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: '10px', marginBottom: '4px' }}>Rooms</div>
          {sectionKeysForSections.map(({ key, label }) => (
            <ToggleLine key={key} label={label} checked={!!sectionPrefs[key]} onChange={(v) => setSection(key, v)} />
          ))}
        </div>

        <div className="card notification-card" style={{ padding: '16px', background: 'rgba(0,0,0,0.2)' }}>
          <div style={{ fontWeight: 600, marginBottom: '4px' }}>Delivery channels</div>
          <div className="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>
            In-site bell alerts work automatically. Optionally also forward enabled alerts to Email or SMS.
          </div>
          <Divider />

          <ToggleLine
            label="Email notifications"
            checked={draft.delivery.email}
            disabled={!hasEmail}
            onChange={(v) => setDraft(d => ({ ...d, delivery: { ...d.delivery, email: v } }))}
          />
          {!hasEmail && <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>Add an email address to enable Email alerts.</div>}

          <ToggleLine 
            label="Text (SMS) notifications"
            checked={draft.delivery.sms}
            disabled={!hasPhone}
            onChange={(v) => setDraft(d => ({ ...d, delivery: { ...d.delivery, sms: v } }))}
          />
          {!hasPhone && <div className="muted" style={{ fontSize: '11px', marginTop: '2px' }}>Add a phone number to enable SMS alerts.</div>}
        </div>

        {isAdmin && (
          <div className="card notification-card" style={{ padding: '16px', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>Admin notifications</div>
            <div className="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>Extra alerts for moderation/monitoring (off by default).</div>
            <Divider />

            <ToggleLine label="New user signups" checked={admin.newUserSignups} onChange={(v) =>
              setDraft(d => ({ ...d, admin: { ...(d.admin ?? admin), newUserSignups: v } }))
            } />
            <ToggleLine label="New forum threads" checked={admin.newForumThreads} onChange={(v) =>
              setDraft(d => ({ ...d, admin: { ...(d.admin ?? admin), newForumThreads: v } }))
            } />
            <ToggleLine label="New forum replies" checked={admin.newForumReplies} onChange={(v) =>
              setDraft(d => ({ ...d, admin: { ...(d.admin ?? admin), newForumReplies: v } }))
            } />
            <div style={{ marginTop: '10px' }}>
              <CollapsibleSection
                label={showAdminEvents ? 'Hide post/user alerts' : 'Post manipulation & user changes...'}
                expanded={showAdminEvents}
                onToggle={() => setShowAdminEvents((v) => !v)}
              >
                <div style={{ marginTop: '6px' }}>
                {ADMIN_EVENT_KEYS.map(({ key, label }) => {
                  const adminEv = draft.adminEvents || defaultAdminEvents();
                  return (
                    <ToggleLine
                      key={key}
                      label={label}
                      checked={!!adminEv[key]}
                      onChange={(v) => setDraft((d) => ({
                        ...d,
                        adminEvents: { ...(d.adminEvents || defaultAdminEvents()), [key]: v }
                      }))}
                    />
                  );
                })}
                </div>
              </CollapsibleSection>
            </div>
          </div>
        )}
      </div>

      {!validation.ok && (
        <div className="notification-alerts">
          <div className="notification-alert">
            {validation.message}
          </div>
        </div>
      )}

      <PrimaryButton
        disabled={saving || !validation.ok}
        onClick={onSave}
        title={dirty ? 'You have unsaved changes' : undefined}
        style={dirty ? { boxShadow: '0 0 16px rgba(52, 225, 255, 0.5)', outline: '2px solid rgba(52, 225, 255, 0.6)' } : undefined}
      >
        {saving ? 'Saving...' : dirty ? 'Save preferences (unsaved changes)' : 'Save preferences'}
      </PrimaryButton>
    </div>
  );
}

/* ---------------------------------------------
   MAIN COMPONENT
--------------------------------------------- */

export default function AccountSettings({ user: initialUser }) {
  const router = useRouter();
  const { 
    loreEnabled, setLoreEnabled,
    uiColorMode, setUiColorMode,
    uiBorderColor, setUiBorderColor,
    uiInvertColors, setUiInvertColors,
    avatarFrameMode, setAvatarFrameMode
  } = useUiPrefs();
  const { boomboxEnabled, setBoomboxEnabled } = useBoomboxPrefs();

  const [user, setUser] = useState(initialUser);
  const [openPanel, setOpenPanel] = useState('none');
  const [saving, setSaving] = useState(false);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(Boolean(user?.google_sub));
  const [hasLocalPassword, setHasLocalPassword] = useState(
    Boolean(user?.password_hash && user.password_hash !== 'oauth_google_only')
  );

  useEffect(() => {
    fetch('/api/auth/google/status', { method: 'GET', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setGoogleOAuthEnabled(Boolean(data.enabled));
      })
      .catch(() => {});

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('google_linked') === '1') {
        setGoogleLinked(true);
        setStatus({ type: 'success', message: 'Google account connected! You can now sign in with Google anytime.', context: 'global' });
      } else if (params.get('google_link_error') === 'already_linked') {
        setStatus({ type: 'error', message: 'That Google account is already linked to another Errl Forum user.', context: 'global' });
      }
    }
  }, []);

  const handleDisconnectGoogle = async () => {
    setSaving(true);
    setStatus({ type: 'idle', message: null, context: 'global' });
    try {
      const res = await fetch('/api/auth/google/unlink', { method: 'POST' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Unable to disconnect Google.');
      setGoogleLinked(false);
      setStatus({ type: 'success', message: 'Google account disconnected.', context: 'global' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message, context: 'global' });
    } finally {
      setSaving(false);
    }
  };
  const [status, setStatus] = useState({ type: 'idle', message: null, context: 'global' });

  // Use useEffect to update user if initialUser changes (e.g. parent refetch)
  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  // Keep section subscriptions synced when toggled from section bells
  useEffect(() => {
    const onSectionSubsUpdated = (event) => {
      const sections = event?.detail?.sections;
      if (!sections || typeof sections !== 'object') return;
      setUser((prev) => (prev ? { ...prev, notify_new_content_sections: JSON.stringify(sections) } : prev));
    };
    window.addEventListener('errl:section-subs-updated', onSectionSubsUpdated);
    return () => window.removeEventListener('errl:section-subs-updated', onSectionSubsUpdated);
  }, []);

  // Derived state for preferences
  const notifPrefs = useMemo(() => {
    const rawSections = user?.notify_new_content_sections ?? user?.notifyNewContentSections;
    const parsed = parseNewContentSectionsJson(rawSections);
    const defaultSections = defaultNewContentSections();
    const newForumThreadSections = Object.fromEntries(
      ALL_NEW_CONTENT_KEYS.map((k) => [k, Object.prototype.hasOwnProperty.call(parsed, k) ? !!parsed[k] : defaultSections[k]])
    );
    return {
    site: {
      // ON by default (v2)
      privateMessages: user?.notify_private_message_enabled !== undefined
        ? Boolean(user.notify_private_message_enabled)
        : (user?.notifyPrivateMessageEnabled !== undefined ? Boolean(user.notifyPrivateMessageEnabled) : true),
      replies: user?.notify_reply_enabled !== undefined
        ? Boolean(user.notify_reply_enabled)
        : (user?.notifyReplyEnabled !== undefined ? Boolean(user.notifyReplyEnabled) : true),
      comments: user?.notify_comment_enabled !== undefined
        ? Boolean(user.notify_comment_enabled)
        : (user?.notifyCommentEnabled !== undefined ? Boolean(user.notifyCommentEnabled) : true),
      mentions: user?.notify_mention_enabled !== undefined
        ? Boolean(user.notify_mention_enabled)
        : (user?.notifyMentionEnabled !== undefined ? Boolean(user.notifyMentionEnabled) : true),
      eventInvites: user?.notify_event_invite_enabled !== undefined
        ? Boolean(user.notify_event_invite_enabled)
        : (user?.notifyEventInviteEnabled !== undefined ? Boolean(user.notifyEventInviteEnabled) : true),
      // OFF by default (v2)
      rsvp: user?.notify_rsvp_enabled !== undefined
        ? Boolean(user.notify_rsvp_enabled)
        : (user?.notifyRsvpEnabled !== undefined ? Boolean(user.notifyRsvpEnabled) : false),
      likes: user?.notify_like_enabled !== undefined
        ? Boolean(user.notify_like_enabled)
        : (user?.notifyLikeEnabled !== undefined ? Boolean(user.notifyLikeEnabled) : false),
      projectUpdates: user?.notify_update_enabled !== undefined
        ? Boolean(user.notify_update_enabled)
        : (user?.notifyUpdateEnabled !== undefined ? Boolean(user.notifyUpdateEnabled) : false),
      conversationUpdates: user?.notify_conversation_updates_enabled !== undefined
        ? Boolean(user.notify_conversation_updates_enabled)
        : (user?.notifyConversationUpdatesEnabled !== undefined ? Boolean(user.notifyConversationUpdatesEnabled) : false),
      newForumThreads: user?.notify_new_forum_threads_enabled !== undefined
        ? Boolean(user.notify_new_forum_threads_enabled)
        : (user?.notifyNewForumThreadsEnabled !== undefined ? Boolean(user.notifyNewForumThreadsEnabled) : false),
      nomadActivity: user?.notify_nomad_activity_enabled !== undefined
        ? Boolean(user.notify_nomad_activity_enabled)
        : (user?.notifyNomadActivityEnabled !== undefined ? Boolean(user.notifyNomadActivityEnabled) : false),
    },
    newForumThreadSections,
    delivery: {
      email: user?.notify_email_enabled !== undefined
        ? Boolean(user.notify_email_enabled)
        : Boolean(user?.notifyEmailEnabled),
      sms: user?.notify_sms_enabled !== undefined
        ? Boolean(user.notify_sms_enabled)
        : Boolean(user?.notifySmsEnabled),
    },
    admin: {
      newUserSignups: user?.notify_admin_new_user_enabled !== undefined
        ? Boolean(user.notify_admin_new_user_enabled)
        : Boolean(user?.notifyAdminNewUserEnabled),
      newForumThreads: user?.notify_admin_new_post_enabled !== undefined
        ? Boolean(user.notify_admin_new_post_enabled)
        : Boolean(user?.notifyAdminNewPostEnabled),
      newForumReplies: user?.notify_admin_new_reply_enabled !== undefined
        ? Boolean(user.notify_admin_new_reply_enabled)
        : Boolean(user?.notifyAdminNewReplyEnabled),
    },
    adminEvents: (() => {
      const raw = user?.notify_admin_events ?? user?.notifyAdminEvents;
      const parsed = parseAdminEventsJson(raw);
      const def = defaultAdminEvents();
      return Object.fromEntries(
        ALL_ADMIN_EVENT_KEYS.map((k) => [k, Object.prototype.hasOwnProperty.call(parsed, k) ? !!parsed[k] : def[k]])
      );
    })()
    };
  }, [user]);

  const siteUi = {
    defaultLandingPage: user?.defaultLandingPage || user?.default_landing_page || 'feed',
    loreMode: loreEnabled,
    colorTheme: uiColorMode,
    borderColor: uiBorderColor || '#34e1ff',
    invertColors: uiInvertColors,
  };

  // Local draft states
  const [contactDraft, setContactDraft] = useState({ email: '', phone: '' });
  const [pwDraft, setPwDraft] = useState({ oldPassword: '', newPassword: '' });
  const [notifDraft, setNotifDraft] = useState(notifPrefs);
  const [customNeonHexInput, setCustomNeonHexInput] = useState(uiBorderColor || '#34e1ff');
  const [portalFxEnabled, setPortalFxEnabled] = useState(true);
  const [borderFxMode, setBorderFxMode] = useState('off');
  const [headerSnakeEnabled, setHeaderSnakeEnabled] = useState(true);
  const [borderFxOpts, setBorderFxOpts] = useState(DEFAULT_BORDER_FX_OPTS);
  const [backdropFx, setBackdropFx] = useState(DEFAULT_BACKDROP_FX);
  const [waveEnabled, setWaveEnabled] = useState(false);
  const [waveOpts, setWaveOpts] = useState(DEFAULT_WAVE_OPTS);

  useEffect(() => {
    const syncFxPrefs = () => {
      try {
        setPortalFxEnabled(window.localStorage.getItem('errl_forum_portal_fx') !== '0');
        setBorderFxMode(window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'off');
        setHeaderSnakeEnabled(readHeaderSnakeEnabled());
        setBorderFxOpts(readBorderFxOpts());
        setBackdropFx(readBackdropFxPrefs());
      } catch (_) {}
    };
    const syncBoomboxWave = () => {
      const next = readBoomboxWavePrefs();
      setWaveEnabled(next.enabled);
      setWaveOpts(next.opts);
    };
    syncFxPrefs();
    syncBoomboxWave();
    window.addEventListener(BORDER_FX_EVENT, syncFxPrefs);
    window.addEventListener('errl:fx-changed', syncFxPrefs);
    window.addEventListener(BOOMBOX_WAVE_EVENT, syncBoomboxWave);
    window.addEventListener('storage', syncFxPrefs);
    window.addEventListener('storage', syncBoomboxWave);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, syncFxPrefs);
      window.removeEventListener('errl:fx-changed', syncFxPrefs);
      window.removeEventListener(BOOMBOX_WAVE_EVENT, syncBoomboxWave);
      window.removeEventListener('storage', syncFxPrefs);
      window.removeEventListener('storage', syncBoomboxWave);
    };
  }, []);

  const patchBorderFxOpts = (patch) => {
    setBorderFxOpts((prev) => {
      const next = { ...prev, ...patch };
      saveBorderFxOpts(next);
      return next;
    });
  };

  const patchBackdropFx = (patch) => {
    setBackdropFx((prev) => {
      const next = { ...prev, ...patch };
      saveBackdropFxPrefs(next);
      return next;
    });
  };

  const handleWaveEnabled = (next) => {
    setWaveEnabled(next);
    saveBoomboxWavePrefs({ enabled: next });
  };

  const patchWaveOpts = (patch) => {
    setWaveOpts((prev) => {
      const next = { ...prev, ...patch };
      saveBoomboxWavePrefs({ opts: next });
      return next;
    });
  };

  // Sync drafts when opening panels
  useEffect(() => {
    if (openPanel === 'editContact' && user) {
      setContactDraft({ email: user.email || '', phone: user.phone || '' });
    }
    if (openPanel === 'changePassword') {
      setPwDraft({ oldPassword: '', newPassword: '' });
    }
    if (openPanel === 'editNotifications' || openPanel === 'editAdminNotifications') {
      setNotifDraft(notifPrefs);
    }
  }, [openPanel, user, notifPrefs]);

  // Keep custom neon hex input in sync with context when theme is Custom Neon
  useEffect(() => {
    const resolved = (uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor)) ? uiBorderColor : '#34e1ff';
    setCustomNeonHexInput(resolved);
  }, [uiColorMode, uiBorderColor]);

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.user) setUser(data.user);
    } catch (_) {}
  };

  /* --- ACTIONS --- */

  const handleSaveContact = async () => {
    setSaving(true);
    try {
      // Save email
      if (contactDraft.email !== user.email) {
        const res = await fetch('/api/auth/set-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: contactDraft.email })
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to update email');
        }
      }
      // Save phone
      if (contactDraft.phone !== user.phone) {
        const res = await fetch('/api/auth/set-phone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: contactDraft.phone || null })
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to update phone');
        }
      }
      await refreshUser();
      setOpenPanel('none');
      setStatus({ type: 'success', message: 'Contact info updated.', context: 'global' });
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePassword = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword: pwDraft.oldPassword, newPassword: pwDraft.newPassword })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to change password');
      }
      setHasLocalPassword(true);
      setOpenPanel('none');
      setStatus({ type: 'success', message: 'Password updated.', context: 'global' });
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifs = async () => {
    setSaving(true);
    try {
      const payload = {
        emailEnabled: notifDraft.delivery.email,
        smsEnabled: notifDraft.delivery.sms,
        rsvpEnabled: notifDraft.site.rsvp,
        likeEnabled: notifDraft.site.likes,
        updateEnabled: notifDraft.site.projectUpdates,
        mentionEnabled: notifDraft.site.mentions,
        replyEnabled: notifDraft.site.replies,
        commentEnabled: notifDraft.site.comments,
        eventInviteEnabled: notifDraft.site.eventInvites,
        privateMessageEnabled: notifDraft.site.privateMessages,
        conversationUpdatesEnabled: notifDraft.site.conversationUpdates,
        newForumThreadSections: notifDraft.newForumThreadSections || {},
        // Admin prefs included here
        adminNewUserEnabled: notifDraft.admin?.newUserSignups,
        adminNewPostEnabled: notifDraft.admin?.newForumThreads,
        adminNewReplyEnabled: notifDraft.admin?.newForumReplies,
        adminEvents: notifDraft.adminEvents || {},
      };

      const res = await fetch('/api/auth/notification-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save preferences');
      }
      const saved = await res.json().catch(() => null);
      if (saved?.notifyNewContentSections && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('errl:section-subs-updated', { detail: { sections: saved.notifyNewContentSections } }));
      }
      await refreshUser();
      setOpenPanel('none');
      setStatus({ type: 'success', message: 'Preferences saved.', context: 'global' });
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSiteUi = async (patch) => {
    // If updating landing page
    if (patch.defaultLandingPage) {
      try {
        await fetch('/api/auth/landing-pref', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ landingPage: patch.defaultLandingPage })
        });
        await refreshUser();
        setStatus({ type: 'success', message: 'Landing page preference saved.', context: 'ui' });
      } catch (err) {
        setStatus({ type: 'error', message: err.message, context: 'ui' });
      }
    }

    // If updating UI prefs
    const newBorderColor = patch.borderColor !== undefined ? patch.borderColor : uiBorderColor;
    const newUi = {
      loreEnabled: patch.loreMode !== undefined ? patch.loreMode : siteUi.loreMode,
      colorMode: patch.colorTheme !== undefined ? patch.colorTheme : siteUi.colorTheme,
      borderColor: newBorderColor,
      invertColors: patch.invertColors !== undefined ? patch.invertColors : siteUi.invertColors
    };

    const uiPrefsDirty =
      patch.loreMode !== undefined ||
      patch.colorTheme !== undefined ||
      patch.invertColors !== undefined ||
      patch.borderColor !== undefined;

    if (uiPrefsDirty) {
      const envLore = process.env.NEXT_PUBLIC_ERRL_USE_LORE === 'true';
      if (envLore && patch.loreMode !== undefined) return; // Locked

      try {
        await fetch('/api/auth/ui-prefs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newUi)
        });
        if (patch.loreMode !== undefined) setLoreEnabled(patch.loreMode);
        if (patch.colorTheme !== undefined) setUiColorMode(patch.colorTheme);
        if (patch.invertColors !== undefined) setUiInvertColors(patch.invertColors);
        if (patch.borderColor !== undefined) setUiBorderColor(patch.borderColor);
        setStatus({ type: 'success', message: 'Display settings saved.', context: 'ui' });
      } catch (err) {
        setStatus({ type: 'error', message: err.message, context: 'ui' });
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = 'https://forum.errl.wtf';
    } catch (_) {}
  };

  /* --- Studio adapters: keep all existing handlers, storage keys,
         events, cookies, and API payloads intact. --- */

  const handleFxTier = (tier) => {
    applyIntensityTier(tier.id);
    setPortalFxEnabled(tier.portalBackdrop);
    setBorderFxMode(tier.borderFx);
    setHeaderSnakeEnabled(tier.headerSnake);
  };

  const handleFxTierStep = (index) => {
    const clamped = Math.max(0, Math.min(FX_INTENSITY_TIERS.length - 1, Math.round(index)));
    const tier = FX_INTENSITY_TIERS[clamped];
    if (tier) handleFxTier(tier);
  };

  const handleColorTheme = (mode) => {
    const payload = { colorTheme: mode };
    if (mode === 2 && !(uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor))) {
      payload.borderColor = '#34e1ff';
    }
    handleSaveSiteUi(payload);
  };

  const handleThemePreset = (presetId) => {
    const preset = THEME_STUDIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setCustomNeonHexInput(preset.borderColor);
    handleSaveSiteUi({
      colorTheme: preset.colorMode,
      borderColor: preset.borderColor,
      invertColors: preset.invertColors,
    });
    const nextBackdrop = {
      ...backdropFx,
      hueEnabled: preset.hueEnabled,
      hueDeg: preset.hueDeg,
      satPct: preset.satPct,
      stars: preset.stars,
      vignette: preset.vignette,
      rbEnabled: preset.rbEnabled,
      rbMode: preset.rbMode,
      rbDensity: preset.rbDensity,
      rbSpeed: preset.rbSpeed,
    };
    setBackdropFx(nextBackdrop);
    saveBackdropFxPrefs(nextBackdrop);
  };

  const handleResetStudio = () => {
    const rainbow = THEME_STUDIO_PRESETS.find((p) => p.id === 'rainbow');
    if (rainbow) {
      setCustomNeonHexInput(rainbow.borderColor);
      handleSaveSiteUi({
        colorTheme: rainbow.colorMode,
        borderColor: rainbow.borderColor,
        invertColors: rainbow.invertColors,
      });
    }
    setAvatarFrameMode('ring');
    setBackdropFx({ ...DEFAULT_BACKDROP_FX });
    saveBackdropFxPrefs({ ...DEFAULT_BACKDROP_FX });
    setBorderFxOpts({ ...DEFAULT_BORDER_FX_OPTS });
    saveBorderFxOpts({ ...DEFAULT_BORDER_FX_OPTS });
    const ambient = FX_INTENSITY_TIERS.find((t) => t.id === 'ambient');
    if (ambient) handleFxTier(ambient);
    setStatus({ type: 'success', message: 'Theme & UI Studio reset to defaults.', context: 'ui' });
  };

  const handleNeonColor = (hex) => {
    setCustomNeonHexInput(hex);
    setUiBorderColor(hex);
    handleSaveSiteUi({ borderColor: hex });
  };

  const handleNeonHexBlur = () => {
    const v = customNeonHexInput.trim();
    const withHash = v.startsWith('#') ? v : v ? '#' + v : '';
    const normalized = /^#[0-9A-Fa-f]{6}$/.test(withHash) ? withHash : (uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff');
    setCustomNeonHexInput(normalized);
    if (normalized !== (uiBorderColor || '#34e1ff')) {
      setUiBorderColor(normalized);
      handleSaveSiteUi({ borderColor: normalized });
    }
  };

  const handlePortalFx = (next) => {
    setPortalFxEnabled(next);
    try {
      window.localStorage.setItem('errl_forum_portal_fx', next ? '1' : '0');
      window.dispatchEvent(new Event('errl:fx-changed'));
    } catch (_) {}
  };

  const handleBorderFxMode = (next) => {
    setBorderFxMode(next);
    try {
      window.localStorage.setItem(FORUM_BORDER_FX_KEY, next);
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
    } catch (_) {}
  };

  const handleHeaderSnake = (next) => {
    setHeaderSnakeEnabled(next);
    try {
      window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, next ? '1' : '0');
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
    } catch (_) {}
  };

  const handleHeaderHeadSelect = (nextHead) => {
    patchBorderFxOpts({ snakeHead: nextHead });
    if (!headerSnakeEnabled) {
      handleHeaderSnake(true);
    }
  };

  const activeTier =
    !portalFxEnabled && borderFxMode === 'off' && !headerSnakeEnabled
      ? 'still'
      : portalFxEnabled && borderFxMode === 'off' && headerSnakeEnabled
        ? 'ambient'
        : portalFxEnabled && borderFxMode === 'diffraction' && headerSnakeEnabled
          ? 'pulse'
          : portalFxEnabled && borderFxMode === 'snake-css' && headerSnakeEnabled
            ? 'overdrive'
            : 'custom';

  const activeTierIndex = Math.max(
    0,
    FX_INTENSITY_TIERS.findIndex((t) => t.id === (activeTier === 'custom' ? 'ambient' : activeTier)),
  );
  const activeTierObj = FX_INTENSITY_TIERS.find((t) => t.id === activeTier) || null;
  const activePresetId = detectThemeStudioPreset(siteUi, backdropFx);
  const colorModeLabel = siteUi.colorTheme === 1 ? 'Mono' : siteUi.colorTheme === 2 ? 'Neon' : 'Rainbow';
  const borderFxLabels = {
    off: 'Off',
    diffraction: 'Diffraction',
    jumper: 'Jumper',
    static: 'Static',
    'snake-css': 'Neon Snake',
  };
  const activeBorderLabel = borderFxLabels[borderFxMode] || 'Off';
  const activeBorderPaused =
    borderFxMode === 'diffraction'
      ? Boolean(borderFxOpts.diffPaused)
      : borderFxMode === 'jumper'
        ? Boolean(borderFxOpts.jumpPaused)
        : borderFxMode === 'static'
          ? !borderFxOpts.staticAnimated
          : borderFxMode === 'snake-css'
            ? Boolean(borderFxOpts.cssSnakePaused)
            : false;

  const toggleActiveBorderPause = () => {
    if (borderFxMode === 'diffraction') patchBorderFxOpts({ diffPaused: !borderFxOpts.diffPaused });
    else if (borderFxMode === 'jumper') patchBorderFxOpts({ jumpPaused: !borderFxOpts.jumpPaused });
    else if (borderFxMode === 'static') patchBorderFxOpts({ staticAnimated: !borderFxOpts.staticAnimated });
    else if (borderFxMode === 'snake-css') patchBorderFxOpts({ cssSnakePaused: !borderFxOpts.cssSnakePaused });
  };

  /* --- RENDER HELPERS --- */

  if (!user) return <div className="muted">Loading account...</div>;

  const contactDirty = contactDraft.email !== (user?.email || '') || (contactDraft.phone || '') !== (user?.phone || '');
  const passwordDirty = Boolean(pwDraft.oldPassword || pwDraft.newPassword);
  const notifDirty = notifPrefsSnapshot(notifDraft) !== notifPrefsSnapshot(notifPrefs);

  const canUseNomadsForSummary = isDripNomadUser(user);
  const enabledCount = countEnabledTriggers(notifPrefs.site);
  const enabledSectionsCount = countEnabledSections(notifPrefs.newForumThreadSections, canUseNomadsForSummary);
  const delivery = deliverySummary(notifPrefs.delivery, Boolean(user.email), Boolean(user.phone));
  const adminOn = user.role === 'admin' && notifPrefs.admin
    ? Object.values(notifPrefs.admin).some(Boolean)
    : false;

  const notifValidation = validateNotificationPrefs({
    prefs: notifDraft,
    hasEmail: Boolean(user.email) || Boolean(contactDraft.email),
    hasPhone: Boolean(user.phone) || Boolean(contactDraft.phone)
  });

  const avatarSrc = user?.avatarUrl || (user?.avatar_key ? getAvatarUrl(user.avatar_key) : null);
  const preferredColorIndex = user?.preferredUsernameColorIndex ?? user?.preferred_username_color_index ?? null;
  const colorIndex = getUsernameColorIndex(user.username, { preferredColorIndex });
  const moodText = user?.profileMoodText ?? user?.profile_mood_text ?? '';
  const moodEmoji = user?.profileMoodEmoji ?? user?.profile_mood_emoji ?? '';
  const headline = user?.profileHeadline ?? user?.profile_headline ?? '';
  const roleLabel =
    user?.role === 'admin'
      ? 'Drip Warden'
      : user?.role === 'mod'
        ? 'Drip Guardian'
        : user?.role === 'drip_nomad'
          ? 'Drip Nomad'
          : 'Driplet';
  const roleColor =
    user?.role === 'admin'
      ? 'var(--role-admin)'
      : user?.role === 'mod'
        ? 'var(--role-mod)'
        : user?.role === 'drip_nomad'
          ? '#00f5a0'
          : 'var(--role-user)';
  const envLoreLocked = process.env.NEXT_PUBLIC_ERRL_USE_LORE === 'true';
  const studioAccent =
    siteUi.colorTheme === 1
      ? '#e5eef7'
      : (uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff');
  const previewBackdropFilter = backdropFx.hueEnabled
    ? `hue-rotate(${backdropFx.hueDeg}deg) saturate(${backdropFx.satPct}%)`
    : undefined;
  const orbitHeadLabelMap = {
    auto: avatarSrc ? 'Auto (Avatar)' : 'Auto (Errl)',
    avatar: 'Avatar',
    errl: 'Errl SVG',
    both: 'Both',
    bubbles: 'Bubbles',
  };
  const orbitStatusBadge = !headerSnakeEnabled
    ? 'Off'
    : borderFxOpts.snakePaused
      ? 'Paused'
      : 'Playing';
  const backdropStatusBadge = !portalFxEnabled
    ? 'Hidden'
    : backdropFx.rbEnabled
      ? `Bubbles · ${backdropFx.rbMode}`
      : 'Calm';

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
      {/* Notice/Status */}
      {status.type === 'success' && status.context !== 'ui' && (
        <div style={{ marginBottom: '16px', padding: '12px', borderRadius: '8px', background: 'rgba(0, 245, 160, 0.15)', color: '#00f5a0', border: '1px solid rgba(0, 245, 160, 0.3)' }}>
          {status.message}
        </div>
      )}

      <div className="account-grid">
        {/* LEFT COLUMN */}
        <div className="stack" style={{ gap: '16px' }}>
          <SettingsCard
            title="Account"
            subtitle="At-a-glance info + quick edits."
          >
            <div className="stack" style={{ gap: '0' }}>
              <Row label="Signed in as" right={<Username name={user.username} colorIndex={colorIndex} />} />
              <Row label="Email" right={<span className="muted">{user.email}</span>} />
              <Row label="Phone" right={<span className="muted">{user.phone || 'Not added'}</span>} />
              {(googleOAuthEnabled || googleLinked) && (
                <Row
                  label="Google Sign-In"
                  right={
                    googleLinked ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#7fffd4', fontSize: '12px', fontWeight: 600 }}>Connected</span>
                        {hasLocalPassword ? (
                          <button
                            type="button"
                            onClick={handleDisconnectGoogle}
                            disabled={saving}
                            style={{
                              fontSize: '11.5px',
                              padding: '3px 8px',
                              borderRadius: '999px',
                              border: '1px solid rgba(255, 130, 150, 0.35)',
                              background: 'rgba(255, 90, 120, 0.1)',
                              color: '#ffb4c2',
                              cursor: 'pointer',
                            }}
                          >
                            Disconnect
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <a
                        href="/api/auth/google?intent=link&next=/account?tab=account"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: '1px solid rgba(52, 225, 255, 0.45)',
                          background: 'rgba(52, 225, 255, 0.12)',
                          color: '#eef9ff',
                          textDecoration: 'none',
                        }}
                      >
                        Connect Google
                      </a>
                    )
                  }
                />
              )}
            </div>
            <Divider />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <SecondaryButton onClick={() => setOpenPanel('editContact')} style={{ width: '100%', textAlign: 'center' }}>Edit contact info</SecondaryButton>
              <SecondaryButton onClick={() => setOpenPanel('changePassword')} style={{ width: '100%', textAlign: 'center' }}>Change password</SecondaryButton>
            </div>
          </SettingsCard>

          <SettingsCard
            title="Notifications"
            subtitle="Summary first. Edit when you feel the need."
            actions={<SecondaryButton onClick={() => setOpenPanel('editNotifications')}>Edit</SecondaryButton>}
          >
            <div className="stack" style={{ gap: '0' }}>
              <Row label="In-site alerts" right={<span className="muted">{enabledCount} triggers · {enabledSectionsCount} {enabledSectionsCount === 1 ? 'section' : 'sections'}</span>} />
              <Row label="Delivery" right={<span className="muted">{delivery}</span>} />
              {user.role === 'admin' && (
                <Row
                  label="Admin alerts"
                  right={
                    <span className="muted">{adminOn ? 'On' : 'Off'}</span>
                  }
                />
              )}
            </div>
          </SettingsCard>

          {/* SEPARATE FEATURE CARD: Errl Boombox */}
          <section className={`card errl-boombox-card${boomboxEnabled ? ' is-active' : ''}`} aria-label="Errl Boombox settings">
            <div className="errl-boombox-card__head">
              <div className="errl-boombox-card__brand">
                <span className="errl-boombox-card__icon" aria-hidden="true">
                  <BoomboxEqIcon />
                </span>
                <div>
                  <h3 className="section-title errl-boombox-card__title">Errl Boombox</h3>
                  <p className="errl-boombox-card__desc">Floating YouTube, SoundCloud &amp; Spotify player.</p>
                </div>
              </div>
              <StudioCheckbox
                id="studio-boombox-enabled"
                label={boomboxEnabled ? 'Enabled' : 'Enable'}
                checked={boomboxEnabled}
                onChange={setBoomboxEnabled}
                className="errl-boombox-card__toggle"
              />
            </div>

            {boomboxEnabled ? (
              <StudioAccordion
                summary="Audio Wave Border"
                badge={waveEnabled ? 'On' : 'Off'}
                className="errl-boombox-card__wave"
              >
                <div className="errl-studio-stack">
                  <div className="errl-studio-check-grid">
                    <StudioCheckbox
                      id="studio-boombox-wave"
                      label="Enable wave border"
                      checked={waveEnabled}
                      onChange={handleWaveEnabled}
                    />
                    <StudioCheckbox
                      id="studio-boombox-corners"
                      label="Pulse corners"
                      checked={Boolean(waveOpts.pulseCorners)}
                      disabled={!waveEnabled}
                      onChange={(checked) => patchWaveOpts({ pulseCorners: checked })}
                    />
                  </div>
                  <div className="errl-studio-field-row errl-studio-field-row--3">
                    <label className="errl-studio-field">
                      <span>Style</span>
                      <select
                        className="errl-studio-select"
                        value={waveOpts.style || 'neon'}
                        disabled={!waveEnabled}
                        onChange={(e) => patchWaveOpts({ style: e.target.value })}
                      >
                        <option value="neon">Neon</option>
                        <option value="rainbow">Rainbow</option>
                        <option value="heat">Heat</option>
                        <option value="color">Custom</option>
                      </select>
                    </label>
                    <label className="errl-studio-field">
                      <span>Shape</span>
                      <select
                        className="errl-studio-select"
                        value={waveOpts.shape || 'sine'}
                        disabled={!waveEnabled}
                        onChange={(e) => patchWaveOpts({ shape: e.target.value })}
                      >
                        <option value="sine">Sine</option>
                        <option value="triangle">Triangle</option>
                        <option value="square">Square</option>
                        <option value="sawtooth">Sawtooth</option>
                        <option value="noise">Noise</option>
                      </select>
                    </label>
                    <label className="errl-studio-field">
                      <span>Band</span>
                      <select
                        className="errl-studio-select"
                        value={waveOpts.band || 'mid'}
                        disabled={!waveEnabled}
                        onChange={(e) => patchWaveOpts({ band: e.target.value })}
                      >
                        <option value="bass">Bass</option>
                        <option value="mid">Mid</option>
                        <option value="treble">Treble</option>
                      </select>
                    </label>
                  </div>
                  {waveOpts.style === 'color' ? (
                    <label className="errl-studio-inline-color">
                      <span>Wave color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={waveOpts.color || '#ec4899'}
                        disabled={!waveEnabled}
                        onChange={(e) => patchWaveOpts({ color: e.target.value })}
                      />
                    </label>
                  ) : null}
                  <div className="errl-studio-knob-row">
                    <StudioKnob
                      id="studio-wave-gain"
                      label="Gain"
                      value={waveOpts.gain}
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      defaultValue={DEFAULT_WAVE_OPTS.gain}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#e879f9"
                      disabled={!waveEnabled}
                      onChange={(v) => patchWaveOpts({ gain: v })}
                    />
                    <StudioKnob
                      id="studio-wave-freq"
                      label="Freq"
                      value={waveOpts.freq}
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      defaultValue={DEFAULT_WAVE_OPTS.freq}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#34e1ff"
                      disabled={!waveEnabled}
                      onChange={(v) => patchWaveOpts({ freq: v })}
                    />
                    <StudioKnob
                      id="studio-wave-width"
                      label="Width"
                      value={waveOpts.thickness}
                      min={1}
                      max={5}
                      step={0.5}
                      defaultValue={DEFAULT_WAVE_OPTS.thickness}
                      formatValue={(v) => `${v.toFixed(1)}px`}
                      accentColor="#00f5a0"
                      disabled={!waveEnabled}
                      onChange={(v) => patchWaveOpts({ thickness: v })}
                    />
                  </div>
                </div>
              </StudioAccordion>
            ) : (
              <p className="errl-boombox-card__hint">Turn on to summon the draggable player and unlock its Audio Wave Border controls.</p>
            )}
          </section>

          <div className="errl-signout-card">
            <button
              type="button"
              onClick={handleSignOut}
              className="errl-signout-btn"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: UNIFIED THEME & UI STUDIO */}
        <div className="stack" style={{ gap: '16px' }}>
          <section id="theme-studio" className="card errl-studio-card" aria-label="Theme and UI Studio">
            <div className="errl-studio-head">
              <div className="errl-studio-head__titles">
                <h3 className="section-title errl-studio-title">Theme &amp; UI Studio</h3>
                <span className="errl-studio-badge">
                  {colorModeLabel} · {activeTierObj ? activeTierObj.label : 'Custom'}
                </span>
              </div>
              <button
                type="button"
                className="errl-studio-reset-btn"
                onClick={handleResetStudio}
                title="Reset theme, backdrop, avatar frame, and FX back to defaults"
              >
                Reset
              </button>
            </div>

            {/* 1. LIVE IDENTITY & THEME PREVIEW STRIP */}
            <div
              className="errl-studio-preview"
              data-preview-mode={String(siteUi.colorTheme)}
              style={{ '--studio-preview-accent': studioAccent }}
            >
              <div
                className="errl-studio-preview__bg"
                aria-hidden="true"
                style={previewBackdropFilter ? { filter: previewBackdropFilter } : undefined}
              >
                {portalFxEnabled && backdropFx.stars ? <span className="errl-studio-preview__stars" /> : null}
                {portalFxEnabled && backdropFx.rbEnabled ? (
                  <span className="errl-studio-preview__bubbles">
                    <i className="b1" />
                    <i className="b2" />
                    <i className="b3" />
                  </span>
                ) : null}
                {portalFxEnabled && backdropFx.vignette ? <span className="errl-studio-preview__vignette" /> : null}
              </div>

              <div className="errl-studio-preview__content">
                <div className={`errl-studio-preview__avatar is-${avatarFrameMode || 'ring'}`}>
                  {avatarSrc ? (
                    <AvatarImage
                      src={avatarSrc}
                      alt={`${user.username} avatar preview`}
                      width={42}
                      height={42}
                      className="errl-studio-preview__avatar-img"
                    />
                  ) : (
                    <ErrlFaceSvg className="errl-studio-preview__avatar-svg" strokeWidth={1.6} />
                  )}
                </div>

                <div className="errl-studio-preview__identity">
                  <div className="errl-studio-preview__name-row">
                    <Username name={user.username} colorIndex={colorIndex} href={false} />
                    <span className="errl-studio-preview__role" style={{ color: roleColor }}>{roleLabel}</span>
                  </div>
                  {(moodText || moodEmoji || headline) ? (
                    <div className="errl-studio-preview__sub">
                      {(moodEmoji || moodText) ? <span>{moodEmoji ? `${moodEmoji} ` : ''}{moodText}</span> : null}
                      {headline ? <span className="errl-studio-preview__headline">{headline}</span> : null}
                    </div>
                  ) : (
                    <div className="errl-studio-preview__sub">Live preview of your avatar, handle color &amp; FX</div>
                  )}
                </div>

                <div className="errl-studio-preview__chips" aria-label="Active FX summary">
                  <span className="errl-studio-chip">
                    {siteUi.colorTheme === 2 ? `Neon ${studioAccent.toUpperCase()}` : colorModeLabel}
                  </span>
                  <span className="errl-studio-chip">
                    Orbit: {headerSnakeEnabled ? (orbitHeadLabelMap[borderFxOpts.snakeHead || 'auto'] || 'On') : 'Off'}
                  </span>
                  <span className="errl-studio-chip">
                    Border: {activeBorderLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. BASIC CONTROLS (compact, always visible) */}
            <div className="errl-studio-section">
              <div className="errl-studio-section__label-row">
                <h4 className="errl-settings-label" style={{ margin: 0 }}>Basic Theme &amp; Intensity</h4>
                {activeTier === 'custom' ? (
                  <span className="errl-studio-custom-pill">Custom mix</span>
                ) : null}
              </div>

              <StudioStepSlider
                id="studio-intensity-slider"
                label="Visual intensity"
                min={0}
                max={3}
                step={1}
                value={activeTierIndex}
                valueText={activeTierObj ? `${activeTierObj.label} (${activeTierObj.speedTag})` : 'Custom'}
                formatValue={() => (activeTierObj ? `${activeTierObj.label} · ${activeTierObj.speedTag}` : 'Custom')}
                accentColor={studioAccent}
                steps={FX_INTENSITY_TIERS.map((tier, idx) => ({
                  value: idx,
                  label: tier.label,
                  badge: tier.speedTag,
                }))}
                onChange={handleFxTierStep}
              />
              <p className="errl-studio-caption">
                {activeTierObj
                  ? activeTierObj.desc
                  : 'Custom mix tuned below. Slide to a stop to reset backdrop, border FX, and header orbit together.'}
              </p>

              <div className="errl-studio-field-row">
                <label className="errl-studio-field">
                  <span>Theme preset</span>
                  <select
                    className="errl-studio-select"
                    value={activePresetId}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') handleThemePreset(e.target.value);
                    }}
                  >
                    {THEME_STUDIO_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>{preset.label}</option>
                    ))}
                    <option value="custom">Custom</option>
                  </select>
                </label>

                <div className="errl-studio-field">
                  <span>Color mode</span>
                  <ThemeSwatches value={siteUi.colorTheme} onSelect={handleColorTheme} />
                </div>
              </div>

              {siteUi.colorTheme === 2 ? (
                <div className="errl-studio-neon-bar">
                  <span className="errl-studio-neon-bar__label">Neon accent</span>
                  <input
                    type="color"
                    className="errl-neon-picker__color"
                    value={(uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor)) ? uiBorderColor : '#34e1ff'}
                    onChange={(e) => handleNeonColor(e.target.value)}
                    title="Pick neon accent color"
                  />
                  <input
                    type="text"
                    className="errl-neon-picker__hex"
                    value={customNeonHexInput}
                    onChange={(e) => setCustomNeonHexInput(e.target.value)}
                    onBlur={handleNeonHexBlur}
                    placeholder="#34e1ff"
                    aria-label="Neon accent hex color"
                  />
                </div>
              ) : null}

              <div className="errl-studio-field">
                <span>Avatar border &amp; username preview</span>
                <AvatarFramePicker
                  value={avatarFrameMode || 'ring'}
                  onSelect={setAvatarFrameMode}
                  avatarSrc={avatarSrc}
                  username={user.username}
                  usernameColorIndex={colorIndex}
                />
              </div>

              <div className="errl-studio-check-grid">
                <StudioCheckbox
                  id="studio-invert-colors"
                  label="Invert colors (Light)"
                  checked={siteUi.invertColors}
                  onChange={(checked) => handleSaveSiteUi({ invertColors: checked })}
                />
                <StudioCheckbox
                  id="studio-lore-mode"
                  label="Lore mode"
                  description={envLoreLocked ? 'Locked by server' : undefined}
                  checked={siteUi.loreMode}
                  disabled={envLoreLocked}
                  onChange={(checked) => handleSaveSiteUi({ loreMode: checked })}
                />
                <StudioCheckbox
                  id="studio-portal-fx"
                  label="Backdrop & bubbles"
                  checked={portalFxEnabled}
                  onChange={handlePortalFx}
                />
                <StudioCheckbox
                  id="studio-header-orbit"
                  label="Header Errl / Avatar"
                  checked={headerSnakeEnabled}
                  onChange={handleHeaderSnake}
                />
              </div>

              <div className="errl-studio-field-row">
                <label className="errl-studio-field">
                  <span>Default landing</span>
                  <select
                    className="errl-studio-select"
                    value={siteUi.defaultLandingPage}
                    onChange={(e) => handleSaveSiteUi({ defaultLandingPage: e.target.value })}
                  >
                    <option value="feed">Feed</option>
                    <option value="home">Home</option>
                  </select>
                </label>

                <label className="errl-studio-field">
                  <span>Header orbit</span>
                  <select
                    className="errl-studio-select"
                    value={borderFxOpts.snakeHead || 'auto'}
                    onChange={(e) => handleHeaderHeadSelect(e.target.value)}
                  >
                    <option value="auto">Auto (Avatar / Errl)</option>
                    <option value="avatar">My Avatar</option>
                    <option value="errl">Errl SVG</option>
                    <option value="both">Errl + Avatar</option>
                    <option value="bubbles">Bubbles only</option>
                  </select>
                </label>
              </div>
            </div>

            <Divider />

            {/* 3. ADVANCED STUDIO ACCORDIONS (closed by default to prevent scrolling) */}
            <div className="errl-studio-accordions">
              <h4 className="errl-settings-label" style={{ margin: '0 0 2px' }}>Advanced Controls</h4>

              {/* ACCORDION A: Backdrop & Bubbles Studio */}
              <StudioAccordion summary="Backdrop & Bubbles Studio" badge={backdropStatusBadge}>
                <div className="errl-studio-stack">
                  <div className="errl-studio-check-grid">
                    <StudioCheckbox
                      id="studio-bg-hue-enabled"
                      label="Hue filter"
                      checked={backdropFx.hueEnabled}
                      onChange={(checked) => patchBackdropFx({ hueEnabled: checked })}
                    />
                    <StudioCheckbox
                      id="studio-bg-stars"
                      label="Starfield"
                      checked={backdropFx.stars}
                      onChange={(checked) => patchBackdropFx({ stars: checked })}
                    />
                    <StudioCheckbox
                      id="studio-bg-vignette"
                      label="Cosmic vignette"
                      checked={backdropFx.vignette}
                      onChange={(checked) => patchBackdropFx({ vignette: checked })}
                    />
                    <StudioCheckbox
                      id="studio-bg-bubbles"
                      label="Rising bubbles"
                      checked={backdropFx.rbEnabled}
                      onChange={(checked) => patchBackdropFx({ rbEnabled: checked })}
                    />
                  </div>

                  <label className="errl-studio-field">
                    <span>Bubble interaction</span>
                    <select
                      className="errl-studio-select"
                      value={backdropFx.rbMode}
                      disabled={!backdropFx.rbEnabled}
                      onChange={(e) => patchBackdropFx({ rbMode: e.target.value })}
                    >
                      <option value="ambient">Ambient Drift</option>
                      <option value="classic">Drag &amp; Fling</option>
                      <option value="pop">Pop Bubbles</option>
                    </select>
                  </label>

                  <div className="errl-studio-knob-row errl-studio-knob-row--2">
                    <StudioKnob
                      id="studio-bg-hue"
                      label="Hue"
                      value={backdropFx.hueDeg}
                      min={0}
                      max={360}
                      step={5}
                      defaultValue={DEFAULT_BACKDROP_FX.hueDeg}
                      formatValue={(v) => `${Math.round(v)}°`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBackdropFx({ hueDeg: v, hueEnabled: true })}
                    />
                    <StudioKnob
                      id="studio-bg-sat"
                      label="Saturation"
                      value={backdropFx.satPct}
                      min={0}
                      max={200}
                      step={5}
                      defaultValue={DEFAULT_BACKDROP_FX.satPct}
                      formatValue={(v) => `${Math.round(v)}%`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBackdropFx({ satPct: v, hueEnabled: true })}
                    />
                  </div>

                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id="studio-bg-density"
                      label="Bubble density"
                      min={0.3}
                      max={2.0}
                      step={0.1}
                      value={backdropFx.rbDensity}
                      disabled={!backdropFx.rbEnabled}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBackdropFx({ rbDensity: v })}
                    />
                    <StudioStepSlider
                      id="studio-bg-speed"
                      label="Rise speed"
                      min={0.25}
                      max={2.5}
                      step={0.05}
                      value={backdropFx.rbSpeed}
                      disabled={!backdropFx.rbEnabled}
                      formatValue={(v) => `${v.toFixed(2)}×`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBackdropFx({ rbSpeed: v })}
                    />
                  </div>
                </div>
              </StudioAccordion>

              {/* ACCORDION B: Experimental Border FX */}
              <StudioAccordion summary="Experimental Border FX" badge={activeBorderLabel}>
                <div className="errl-studio-stack">
                  <div className="errl-studio-bar">
                    <label className="errl-studio-field" style={{ flex: 1 }}>
                      <span>Border effect</span>
                      <select
                        className="errl-studio-select"
                        value={borderFxMode}
                        onChange={(e) => handleBorderFxMode(e.target.value)}
                      >
                        <option value="off">Off (Default)</option>
                        <option value="diffraction">Diffraction</option>
                        <option value="jumper">Gradient Jumper</option>
                        <option value="static">Static Noise</option>
                        <option value="snake-css">Neon Snake (CSS)</option>
                      </select>
                    </label>
                    {borderFxMode !== 'off' ? (
                      <button
                        type="button"
                        className={`errl-fx-play-btn${activeBorderPaused ? ' is-paused' : ' is-playing'}`}
                        aria-pressed={activeBorderPaused}
                        onClick={toggleActiveBorderPause}
                      >
                        <span aria-hidden="true">{activeBorderPaused ? '▶' : '⏸'}</span>
                        <span>{activeBorderPaused ? 'Play' : 'Pause'}</span>
                      </button>
                    ) : null}
                  </div>

                  {borderFxMode === 'diffraction' ? (
                    <div className="errl-studio-stack">
                      <label className="errl-studio-field">
                        <span>Palette</span>
                        <select
                          className="errl-studio-select"
                          value={borderFxOpts.diffPalette}
                          onChange={(e) => patchBorderFxOpts({ diffPalette: Number(e.target.value) })}
                        >
                          {DIFFRACTION_PALETTES.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </label>
                      <div className="errl-studio-knob-row errl-studio-knob-row--2">
                        <StudioKnob
                          id="studio-diff-width"
                          label="Width"
                          value={borderFxOpts.diffWidth}
                          min={1}
                          max={8}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.diffWidth}
                          formatValue={(v) => `${v}px`}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ diffWidth: v })}
                        />
                        <StudioKnob
                          id="studio-diff-speed"
                          label="Speed"
                          value={borderFxOpts.diffSpeed}
                          min={0.5}
                          max={10}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.diffSpeed}
                          formatValue={(v) => `${v}×`}
                          accentColor="#e879f9"
                          onChange={(v) => patchBorderFxOpts({ diffSpeed: v })}
                        />
                      </div>
                      <div className="errl-studio-check-grid errl-studio-check-grid--3">
                        <StudioCheckbox id="studio-diff-mirror" label="Mirror" checked={borderFxOpts.diffMirror} onChange={(c) => patchBorderFxOpts({ diffMirror: c })} />
                        <StudioCheckbox id="studio-diff-contrast" label="Contrast" checked={borderFxOpts.diffDiffract} onChange={(c) => patchBorderFxOpts({ diffDiffract: c })} />
                        <StudioCheckbox id="studio-diff-rev" label="Reverse" checked={borderFxOpts.diffReverse} onChange={(c) => patchBorderFxOpts({ diffReverse: c })} />
                      </div>
                    </div>
                  ) : null}

                  {borderFxMode === 'jumper' ? (
                    <div className="errl-studio-stack">
                      <label className="errl-studio-field">
                        <span>Palette</span>
                        <select
                          className="errl-studio-select"
                          value={borderFxOpts.jumpPalette}
                          onChange={(e) => patchBorderFxOpts({ jumpPalette: e.target.value })}
                        >
                          <option value="rainbow">Rainbow</option>
                          <option value="cool">Cool</option>
                          <option value="warm">Warm</option>
                          <option value="cyber">Cyber</option>
                        </select>
                      </label>
                      <div className="errl-studio-knob-row errl-studio-knob-row--2">
                        <StudioKnob
                          id="studio-jump-width"
                          label="Width"
                          value={borderFxOpts.jumpWidth}
                          min={1}
                          max={8}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.jumpWidth}
                          formatValue={(v) => `${v}px`}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ jumpWidth: v })}
                        />
                        <StudioKnob
                          id="studio-jump-speed"
                          label="Speed"
                          value={borderFxOpts.jumpSpeed}
                          min={0.5}
                          max={10}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.jumpSpeed}
                          formatValue={(v) => `${v}×`}
                          accentColor="#e879f9"
                          onChange={(v) => patchBorderFxOpts({ jumpSpeed: v })}
                        />
                      </div>
                      <div className="errl-studio-check-grid">
                        <StudioCheckbox id="studio-jump-enabled" label="Quantum Jump" checked={borderFxOpts.jumpEnabled} onChange={(c) => patchBorderFxOpts({ jumpEnabled: c })} />
                        <StudioCheckbox id="studio-jump-mirror" label="Mirror" checked={borderFxOpts.jumpMirror} onChange={(c) => patchBorderFxOpts({ jumpMirror: c })} />
                        <StudioCheckbox id="studio-jump-repeat" label="Repeating" checked={borderFxOpts.jumpDiffract} onChange={(c) => patchBorderFxOpts({ jumpDiffract: c })} />
                        <StudioCheckbox id="studio-jump-rev" label="Reverse" checked={Boolean(borderFxOpts.jumpReverse)} onChange={(c) => patchBorderFxOpts({ jumpReverse: c })} />
                      </div>
                      {borderFxOpts.jumpEnabled ? (
                        <StudioStepSlider
                          id="studio-jump-timer"
                          label="Jump timer"
                          min={1}
                          max={20}
                          step={0.5}
                          value={borderFxOpts.jumpIntervalSec}
                          formatValue={(v) => `${v}s`}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ jumpIntervalSec: v })}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {borderFxMode === 'static' ? (
                    <div className="errl-studio-stack">
                      <label className="errl-studio-field">
                        <span>Target</span>
                        <select
                          className="errl-studio-select"
                          value={borderFxOpts.staticTarget || 'border'}
                          onChange={(e) => patchBorderFxOpts({ staticTarget: e.target.value })}
                        >
                          <option value="border">Border only</option>
                          <option value="header">Header only</option>
                          <option value="border-crt">Border + Subtle CRT</option>
                        </select>
                      </label>
                      <div className="errl-studio-knob-row">
                        <StudioKnob
                          id="studio-static-density"
                          label="Density"
                          value={borderFxOpts.staticFreq}
                          min={0.15}
                          max={0.95}
                          step={0.05}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.staticFreq}
                          formatValue={(v) => v.toFixed(2)}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ staticFreq: v })}
                        />
                        <StudioKnob
                          id="studio-static-width"
                          label="Width"
                          value={borderFxOpts.staticWidth}
                          min={1}
                          max={6}
                          step={1}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.staticWidth}
                          formatValue={(v) => `${v}px`}
                          accentColor="#e879f9"
                          onChange={(v) => patchBorderFxOpts({ staticWidth: v })}
                        />
                        <StudioKnob
                          id="studio-static-bright"
                          label="Bright"
                          value={borderFxOpts.staticBrightness}
                          min={0.5}
                          max={2.2}
                          step={0.1}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.staticBrightness}
                          formatValue={(v) => v.toFixed(1)}
                          accentColor="#00f5a0"
                          onChange={(v) => patchBorderFxOpts({ staticBrightness: v })}
                        />
                      </div>
                      <div className="errl-studio-check-grid">
                        <StudioCheckbox id="studio-static-mono" label="Monochrome" checked={borderFxOpts.staticMono} onChange={(c) => patchBorderFxOpts({ staticMono: c })} />
                        {!borderFxOpts.staticMono ? (
                          <label className="errl-studio-inline-color">
                            <span>Tint</span>
                            <input
                              type="color"
                              className="errl-fx-tune__color"
                              value={borderFxOpts.staticColor}
                              onChange={(e) => patchBorderFxOpts({ staticColor: e.target.value })}
                            />
                          </label>
                        ) : null}
                      </div>
                      {borderFxOpts.staticAnimated ? (
                        <StudioStepSlider
                          id="studio-static-speed"
                          label="Anim speed"
                          min={0}
                          max={100}
                          step={5}
                          value={borderFxOpts.staticAnimSpeed}
                          formatValue={(v) => `${v}`}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ staticAnimSpeed: v })}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {borderFxMode === 'snake-css' ? (
                    <div className="errl-studio-stack">
                      <div className="errl-studio-knob-row errl-studio-knob-row--2">
                        <StudioKnob
                          id="studio-css-snake-width"
                          label="Width"
                          value={borderFxOpts.cssSnakeWidth}
                          min={1}
                          max={8}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.cssSnakeWidth}
                          formatValue={(v) => `${v}px`}
                          accentColor={studioAccent}
                          onChange={(v) => patchBorderFxOpts({ cssSnakeWidth: v })}
                        />
                        <StudioKnob
                          id="studio-css-snake-speed"
                          label="Speed"
                          value={borderFxOpts.cssSnakeSpeed}
                          min={0.5}
                          max={8}
                          step={0.5}
                          defaultValue={DEFAULT_BORDER_FX_OPTS.cssSnakeSpeed}
                          formatValue={(v) => `${v}×`}
                          accentColor="#e879f9"
                          onChange={(v) => patchBorderFxOpts({ cssSnakeSpeed: v })}
                        />
                      </div>
                      <StudioCheckbox id="studio-css-snake-rev" label="Reverse direction" checked={borderFxOpts.cssSnakeReverse} onChange={(c) => patchBorderFxOpts({ cssSnakeReverse: c })} />
                    </div>
                  ) : null}
                </div>
              </StudioAccordion>

              {/* ACCORDION C: Header Orbit & Bubble Snake */}
              <StudioAccordion summary="Header Orbit & Bubble Snake" badge={orbitStatusBadge}>
                <div className="errl-studio-stack">
                  <div className="errl-studio-bar">
                    <label className="errl-studio-field" style={{ flex: 1 }}>
                      <span>Orbit head</span>
                      <select
                        className="errl-studio-select"
                        value={borderFxOpts.snakeHead || 'auto'}
                        onChange={(e) => handleHeaderHeadSelect(e.target.value)}
                      >
                        <option value="auto">Auto (Avatar / Errl)</option>
                        <option value="avatar">My Avatar</option>
                        <option value="errl">Errl SVG</option>
                        <option value="both">Errl + Avatar</option>
                        <option value="bubbles">Bubbles only</option>
                      </select>
                    </label>
                    {headerSnakeEnabled ? (
                      <button
                        type="button"
                        className={`errl-fx-play-btn${borderFxOpts.snakePaused ? ' is-paused' : ' is-playing'}`}
                        aria-pressed={Boolean(borderFxOpts.snakePaused)}
                        onClick={() => patchBorderFxOpts({ snakePaused: !borderFxOpts.snakePaused })}
                      >
                        <span aria-hidden="true">{borderFxOpts.snakePaused ? '▶' : '⏸'}</span>
                        <span>{borderFxOpts.snakePaused ? 'Play' : 'Pause'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="errl-fx-play-btn is-paused"
                        onClick={() => handleHeaderSnake(true)}
                      >
                        <span aria-hidden="true">▶</span>
                        <span>Enable</span>
                      </button>
                    )}
                  </div>

                  <div className="errl-studio-knob-row">
                    <StudioKnob
                      id="studio-snake-trail"
                      label="Trail"
                      value={borderFxOpts.snakeCount}
                      min={0}
                      max={100}
                      step={1}
                      defaultValue={DEFAULT_BORDER_FX_OPTS.snakeCount}
                      formatValue={(v) => (v === 0 ? 'Solo' : String(v))}
                      accentColor={studioAccent}
                      disabled={!headerSnakeEnabled}
                      onChange={(v) => patchBorderFxOpts({ snakeCount: v })}
                    />
                    <StudioKnob
                      id="studio-snake-speed"
                      label="Speed"
                      value={borderFxOpts.snakeSpeed}
                      min={0.2}
                      max={5.0}
                      step={0.1}
                      defaultValue={DEFAULT_BORDER_FX_OPTS.snakeSpeed}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#e879f9"
                      disabled={!headerSnakeEnabled}
                      onChange={(v) => patchBorderFxOpts({ snakeSpeed: v })}
                    />
                    <StudioKnob
                      id="studio-snake-rail"
                      label="Rail"
                      value={borderFxOpts.snakeRailWidth}
                      min={0}
                      max={8}
                      step={1}
                      defaultValue={DEFAULT_BORDER_FX_OPTS.snakeRailWidth}
                      formatValue={(v) => (v === 0 ? 'Off' : `${v}px`)}
                      accentColor="#00f5a0"
                      disabled={!headerSnakeEnabled}
                      onChange={(v) => patchBorderFxOpts({ snakeRailWidth: v })}
                    />
                  </div>

                  <div className="errl-studio-check-grid">
                    <StudioCheckbox
                      id="studio-snake-autogrow"
                      label="Auto Grow"
                      checked={Boolean(borderFxOpts.snakeAutoGrow)}
                      disabled={!headerSnakeEnabled}
                      onChange={(checked) => patchBorderFxOpts({ snakeAutoGrow: checked })}
                    />
                    <StudioCheckbox
                      id="studio-snake-hyper"
                      label="Hyper Cycle (60s)"
                      checked={Boolean(borderFxOpts.snakeHyperCycle)}
                      disabled={!headerSnakeEnabled}
                      onChange={(checked) => patchBorderFxOpts({ snakeHyperCycle: checked })}
                    />
                  </div>
                </div>
              </StudioAccordion>
            </div>

            {status.context === 'ui' && status.message && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: status.type === 'error' ? '1px solid rgba(255, 107, 107, 0.6)' : '1px solid rgba(0, 245, 160, 0.5)',
                  background: status.type === 'error' ? 'rgba(255, 107, 107, 0.08)' : 'rgba(0, 245, 160, 0.12)',
                  color: status.type === 'error' ? '#ff8a8a' : '#00f5a0',
                  fontSize: '12.5px',
                  lineHeight: '1.4',
                  wordBreak: 'break-word',
                }}
              >
                {status.message}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Sheets */}
      <EditSheet open={openPanel === 'editContact'} title="Edit contact info" onClose={() => setOpenPanel('none')} dirty={contactDirty}>
        <ContactEditor draft={contactDraft} onChange={setContactDraft} saving={saving} onSave={handleSaveContact} />
      </EditSheet>

      <EditSheet open={openPanel === 'changePassword'} title="Change password" onClose={() => setOpenPanel('none')} dirty={passwordDirty}>
        <PasswordEditor draft={pwDraft} onChange={setPwDraft} saving={saving} onSave={handleSavePassword} />
      </EditSheet>

      <EditSheet open={openPanel === 'editNotifications'} title="Edit notifications" onClose={() => setOpenPanel('none')} dirty={notifDirty}>
        <NotificationsEditor user={user} draft={notifDraft} setDraft={setNotifDraft} validation={notifValidation} saving={saving} onSave={handleSaveNotifs} dirty={notifDirty} />
      </EditSheet>

      <style jsx>{`
        .account-grid {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        @media (min-width: 1024px) {
          .account-grid {
            display: grid;
            grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
            align-items: start;
          }
        }
      `}</style>
      <style jsx global>{`
        .secondary-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 6px 14px;
          font-size: 12px;
          letter-spacing: 0.02em;
          text-transform: none;
          border-radius: 999px;
          background: linear-gradient(135deg, rgba(52, 225, 255, 0.9), rgba(255, 52, 245, 0.9));
          color: #001018;
          border: none;
          box-shadow: 0 0 10px rgba(52, 225, 255, 0.35);
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          outline: none;
        }
        .secondary-button:hover:not(:disabled) {
          box-shadow: 0 0 14px rgba(52, 225, 255, 0.45);
        }
        .secondary-button:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(52, 225, 255, 0.5);
        }
        .secondary-button:active:not(:disabled) {
          transform: translateY(1px);
        }
        .secondary-button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
          box-shadow: none;
        }
        @media (max-width: 767px) {
          .secondary-button {
            padding: 6px 12px;
            font-size: 11px;
          }
        }
        .account-native-select {
          appearance: auto;
          background: transparent;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 4px;
          padding: 4px 8px;
          font: inherit;
          color: inherit;
          box-shadow: none;
          cursor: pointer;
          min-width: 0;
          max-width: 100%;
        }
        .account-native-select:focus-visible {
          outline: 2px solid rgba(52, 225, 255, 0.8);
          outline-offset: 1px;
        }
      `}</style>
    </div>
  );
}
