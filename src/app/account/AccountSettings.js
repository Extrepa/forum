'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useBoomboxPrefs } from '../../components/BoomboxPrefsProvider';
import Username from '../../components/Username';
import CreatePostModal from '../../components/CreatePostModal';
import DeleteConfirmModal from '../../components/DeleteConfirmModal';
import ForumStyleControls from '../../components/ForumStyleControls';
import ErrlSelect from '../../components/ErrlSelect';
import { clearStylePreview, setStylePreview } from '../../lib/stylePreviewBus';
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
  BOOMBOX_WAVE_EVENT,
  DEFAULT_WAVE_OPTS,
  readBoomboxWavePrefs,
  saveBoomboxWavePrefs,
} from '../../components/boombox/storage';
import {
  BoomboxEqIcon,
  PaletteChips,
  SegmentedPills,
  StudioAccordion,
  StudioCheckbox,
  StudioStepSlider,
} from '../../components/CompactFxControls';
import { MobileSliderLockGroup, useMobileSliderLockPref } from '../../components/MobileSliderGuard';

/* ---------------------------------------------
   BOOMBOX OPTION SETS
--------------------------------------------- */

const WAVE_SHAPE_OPTIONS = [
  { value: 'sine', label: 'Sine' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'square', label: 'Square' },
  { value: 'sawtooth', label: 'Sawtooth' },
  { value: 'noise', label: 'Noise' },
];

const WAVE_BAND_OPTIONS = [
  { value: 'bass', label: 'Bass' },
  { value: 'mid', label: 'Mid' },
  { value: 'treble', label: 'Treble' },
];

const BOOMBOX_PREVIEW_KEYS = ['boomboxEnabled', 'boomboxWaveEnabled', 'boomboxWaveOpts'];

function shallowEqualObj(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const k = keysA[i];
    if (a[k] !== b[k]) return false;
  }
  return true;
}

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

function ContactEditor({
  draft,
  onChange,
  saving,
  onSave,
  googleLinked = false,
  hasLocalPassword = false,
  onDisconnectGoogle = null,
}) {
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

      {googleLinked && hasLocalPassword && typeof onDisconnectGoogle === 'function' ? (
        <div
          style={{
            marginTop: '4px',
            paddingTop: '14px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'rgba(255, 220, 228, 0.9)' }}>
            Connected Sign-In
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '12px', lineHeight: 1.4 }}>
            Google Sign-In is currently linked. Disconnecting requires confirmation and leaves your email/password sign-in active.
          </p>
          <button
            type="button"
            onClick={onDisconnectGoogle}
            disabled={saving}
            style={{
              alignSelf: 'flex-start',
              fontSize: '12px',
              padding: '6px 12px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 130, 150, 0.42)',
              background: 'rgba(255, 90, 120, 0.1)',
              color: '#ffb4c2',
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            Disconnect Google Sign-In
          </button>
        </div>
      ) : null}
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
            Synced with the bell icon on each section page.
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

export default function AccountSettings({ user: initialUser, section = 'account', onDirtyChange = null, guardRef = null }) {
  const { enabled: mobileSliderLockEnabled, setEnabled: setMobileSliderLockEnabled } = useMobileSliderLockPref();
  const router = useRouter();
  const { boomboxEnabled, setBoomboxEnabled } = useBoomboxPrefs();

  const [user, setUser] = useState(initialUser);
  const [openPanel, setOpenPanel] = useState('none');
  const [saving, setSaving] = useState(false);
  const [studioDirtyState, setStudioDirtyState] = useState({ dirty: false, count: 0, saving: false });
  const [pendingExit, setPendingExit] = useState(null);
  const [leaveError, setLeaveError] = useState(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const studioControllerRef = useRef(null);
  const leaveDialogRef = useRef(null);
  const bypassUnloadRef = useRef(false);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(Boolean(user?.google_sub));
  const [confirmUnlinkGoogle, setConfirmUnlinkGoogle] = useState(false);
  const [hasLocalPassword, setHasLocalPassword] = useState(
    Boolean(user?.password_hash && user.password_hash !== 'oauth_google_only')
  );
  const [status, setStatus] = useState({ type: 'idle', message: null, context: 'global' });
  const statusTimerRef = useRef(null);

  const clearAccountStatus = useCallback(() => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatus({ type: 'idle', message: null, context: 'global' });
  }, []);

  const showAccountStatus = useCallback((type, message, { autoClearMs = 4200 } = {}) => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatus({ type, message, context: 'global' });
    if (type !== 'error' && autoClearMs > 0 && message) {
      statusTimerRef.current = window.setTimeout(() => {
        statusTimerRef.current = null;
        setStatus({ type: 'idle', message: null, context: 'global' });
      }, autoClearMs);
    }
  }, []);

  useEffect(() => () => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
  }, []);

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
        showAccountStatus('success', 'Google account connected! You can now sign in with Google anytime.');
      } else if (params.get('google_link_error') === 'already_linked') {
        showAccountStatus('error', 'That Google account is already linked to another Errl Forum user.', { autoClearMs: 0 });
      }
    }
  }, [showAccountStatus]);

  const handleDisconnectGoogle = async () => {
    setSaving(true);
    clearAccountStatus();
    try {
      const res = await fetch('/api/auth/google/unlink', { method: 'POST' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Unable to disconnect Google.');
      setGoogleLinked(false);
      setConfirmUnlinkGoogle(false);
      showAccountStatus('success', 'Google account disconnected.');
    } catch (err) {
      showAccountStatus('error', err.message, { autoClearMs: 0 });
    } finally {
      setSaving(false);
    }
  };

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

  // Local draft states
  const [contactDraft, setContactDraft] = useState({ email: '', phone: '' });
  const [pwDraft, setPwDraft] = useState({ oldPassword: '', newPassword: '' });
  const [notifDraft, setNotifDraft] = useState(notifPrefs);
  const [savedBoombox, setSavedBoombox] = useState(() => ({
    enabled: Boolean(boomboxEnabled),
    waveEnabled: false,
    waveOpts: { ...DEFAULT_WAVE_OPTS },
  }));
  const [boomboxDraft, setBoomboxDraft] = useState(() => ({
    enabled: Boolean(boomboxEnabled),
    waveEnabled: false,
    waveOpts: { ...DEFAULT_WAVE_OPTS },
  }));
  const [savedLanding, setSavedLanding] = useState(
    () => initialUser?.defaultLandingPage || initialUser?.default_landing_page || 'feed',
  );
  const [landingDraft, setLandingDraft] = useState(
    () => initialUser?.defaultLandingPage || initialUser?.default_landing_page || 'feed',
  );

  const landingDirty = landingDraft !== savedLanding;
  const landingDirtyRef = useRef(landingDirty);
  landingDirtyRef.current = landingDirty;

  useEffect(() => {
    if (landingDirtyRef.current) return;
    const nextLanding = user?.defaultLandingPage || user?.default_landing_page || 'feed';
    setSavedLanding(nextLanding);
    setLandingDraft(nextLanding);
  }, [user?.defaultLandingPage, user?.default_landing_page]);

  const boomboxDirtyCount = useMemo(() => {
    let n = 0;
    if (Boolean(boomboxDraft.enabled) !== Boolean(savedBoombox.enabled)) n += 1;
    if (Boolean(boomboxDraft.waveEnabled) !== Boolean(savedBoombox.waveEnabled)) n += 1;
    if (!shallowEqualObj(boomboxDraft.waveOpts, savedBoombox.waveOpts)) n += 1;
    return n;
  }, [boomboxDraft, savedBoombox]);

  const boomboxDirty = boomboxDirtyCount > 0;
  const boomboxDirtyRef = useRef(boomboxDirty);
  boomboxDirtyRef.current = boomboxDirty;

  useEffect(() => {
    const syncBoombox = () => {
      if (boomboxDirtyRef.current) return;
      const next = readBoomboxWavePrefs();
      const snap = {
        enabled: Boolean(boomboxEnabled),
        waveEnabled: Boolean(next.enabled),
        waveOpts: { ...DEFAULT_WAVE_OPTS, ...next.opts },
      };
      setSavedBoombox(snap);
      setBoomboxDraft(snap);
    };
    syncBoombox();
    window.addEventListener(BOOMBOX_WAVE_EVENT, syncBoombox);
    window.addEventListener('storage', syncBoombox);
    return () => {
      window.removeEventListener(BOOMBOX_WAVE_EVENT, syncBoombox);
      window.removeEventListener('storage', syncBoombox);
    };
  }, [boomboxEnabled]);

  useEffect(() => () => {
    clearStylePreview(BOOMBOX_PREVIEW_KEYS);
  }, []);

  const updateBoomboxDraft = useCallback((updater) => {
    setBoomboxDraft((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      setStylePreview({
        boomboxEnabled: next.enabled,
        boomboxWaveEnabled: next.waveEnabled,
        boomboxWaveOpts: next.waveOpts,
      });
      return next;
    });
  }, []);

  const handleBoomboxToggle = (next) => {
    updateBoomboxDraft((prev) => ({ ...prev, enabled: next }));
  };

  const handleWaveEnabled = (next) => {
    updateBoomboxDraft((prev) => ({ ...prev, waveEnabled: next }));
  };

  const patchWaveOpts = (patch) => {
    updateBoomboxDraft((prev) => ({
      ...prev,
      waveOpts: { ...prev.waveOpts, ...patch },
    }));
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
      showAccountStatus('success', 'Contact info updated.');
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
      showAccountStatus('success', 'Password updated.');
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
      showAccountStatus('success', 'Preferences saved.');
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = 'https://forum.errl.wtf';
    } catch (_) {}
  };

  /* --- RENDER HELPERS --- */

  const contactDirty = contactDraft.email !== (user?.email || '') || (contactDraft.phone || '') !== (user?.phone || '');
  const passwordDirty = Boolean(pwDraft.oldPassword || pwDraft.newPassword);
  const notifDirty = notifPrefsSnapshot(notifDraft) !== notifPrefsSnapshot(notifPrefs);

  const totalDirtyCount = studioDirtyState.count + boomboxDirtyCount + (landingDirty ? 1 : 0);
  const hasPageDirty = studioDirtyState.dirty || boomboxDirty || landingDirty;
  const anySaving = studioDirtyState.saving || leaveBusy;
  const hasAnyUnsaved =
    hasPageDirty ||
    (openPanel === 'editContact' && contactDirty) ||
    (openPanel === 'changePassword' && passwordDirty) ||
    (openPanel === 'editNotifications' && notifDirty);
  const hasStatusFeedback = Boolean(status.message && status.type !== 'idle');

  // Clear non-error status banners as soon as a new edit is made so the dirty footer takes over cleanly
  useEffect(() => {
    if (hasPageDirty && (status.type === 'success' || status.type === 'info')) {
      clearAccountStatus();
    }
  }, [hasPageDirty, status.type, clearAccountStatus]);

  const handleSaveAll = useCallback(async () => {
    setLeaveError(null);
    let studioRes = { ok: true };
    if (studioControllerRef.current?.save) {
      studioRes = await studioControllerRef.current.save();
    }
    if (!studioRes?.ok) {
      const errMsg = studioRes?.error || 'Could not save style settings.';
      showAccountStatus('error', errMsg, { autoClearMs: 0 });
      return studioRes || { ok: false, error: errMsg };
    }
    if (boomboxDirtyRef.current) {
      if (Boolean(boomboxDraft.enabled) !== Boolean(savedBoombox.enabled)) {
        setBoomboxEnabled(boomboxDraft.enabled);
      }
      if (
        Boolean(boomboxDraft.waveEnabled) !== Boolean(savedBoombox.waveEnabled) ||
        !shallowEqualObj(boomboxDraft.waveOpts, savedBoombox.waveOpts)
      ) {
        saveBoomboxWavePrefs({
          enabled: boomboxDraft.waveEnabled,
          opts: boomboxDraft.waveOpts,
        });
      }
      clearStylePreview(BOOMBOX_PREVIEW_KEYS);
      setSavedBoombox({
        enabled: boomboxDraft.enabled,
        waveEnabled: boomboxDraft.waveEnabled,
        waveOpts: { ...boomboxDraft.waveOpts },
      });
    }
    if (landingDirtyRef.current) {
      const res = await fetch('/api/auth/landing-pref', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ landingPage: landingDraft }),
      });
      if (!res.ok) {
        const errMsg = 'Could not save landing page.';
        showAccountStatus('error', errMsg, { autoClearMs: 0 });
        return { ok: false, error: errMsg };
      }
      setSavedLanding(landingDraft);
      await refreshUser();
    }
    showAccountStatus('success', 'All settings saved.');
    return { ok: true };
  }, [boomboxDraft, landingDraft, savedBoombox, setBoomboxEnabled, showAccountStatus]);

  const handleDiscardAll = useCallback(() => {
    setLeaveError(null);
    if (studioControllerRef.current?.discard) {
      studioControllerRef.current.discard();
    }
    setBoomboxDraft({
      enabled: savedBoombox.enabled,
      waveEnabled: savedBoombox.waveEnabled,
      waveOpts: { ...savedBoombox.waveOpts },
    });
    setLandingDraft(savedLanding);
    clearStylePreview(BOOMBOX_PREVIEW_KEYS);
    showAccountStatus('info', 'Unsaved changes discarded.', { autoClearMs: 3200 });
  }, [savedBoombox, savedLanding, showAccountStatus]);

  // Report page dirty state upward when requested
  useEffect(() => {
    if (typeof onDirtyChange === 'function') {
      onDirtyChange({ dirty: hasPageDirty, count: totalDirtyCount });
    }
  }, [hasPageDirty, totalDirtyCount, onDirtyChange]);

  // Expose tab-switch guard to AccountTabsClient
  useEffect(() => {
    if (!guardRef) return;
    guardRef.current = {
      hasUnsaved: () => hasPageDirty,
      confirmLeave: (onProceed) => {
        setLeaveError(null);
        setPendingExit({ kind: 'callback', onProceed });
      },
    };
  }, [guardRef, hasPageDirty]);

  // 1) Browser unload / reload / external navigation guard
  useEffect(() => {
    if (!hasAnyUnsaved) return undefined;
    const onBeforeUnload = (e) => {
      if (bypassUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasAnyUnsaved]);

  // 2) In-app anchor link capture guard (only active when page has unsaved changes)
  useEffect(() => {
    if (!hasPageDirty) return undefined;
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
      setLeaveError(null);
      setPendingExit({
        kind: 'link',
        href: targetUrl.href,
        isSameOrigin: targetUrl.origin === window.location.origin,
        relativeHref: `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`,
      });
    };
    document.addEventListener('click', onClickCapture, true);
    return () => document.removeEventListener('click', onClickCapture, true);
  }, [hasPageDirty]);

  // Sync native <dialog> open/close state with pendingExit
  useEffect(() => {
    const dialog = leaveDialogRef.current;
    if (!dialog) return;
    if (pendingExit) {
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
  }, [pendingExit]);

  const executePendingExit = (exitTarget) => {
    if (!exitTarget) return;
    bypassUnloadRef.current = true;
    setPendingExit(null);
    if (exitTarget.kind === 'callback' && typeof exitTarget.onProceed === 'function') {
      exitTarget.onProceed();
    } else if (exitTarget.kind === 'link') {
      if (exitTarget.isSameOrigin) {
        router.push(exitTarget.relativeHref);
      } else {
        window.location.href = exitTarget.href;
      }
    }
    window.setTimeout(() => {
      bypassUnloadRef.current = false;
    }, 800);
  };

  const handleStay = () => {
    setLeaveError(null);
    setPendingExit(null);
  };

  const handleDiscardAndLeave = () => {
    const target = pendingExit;
    handleDiscardAll();
    executePendingExit(target);
  };

  const handleSaveAndLeave = async () => {
    const target = pendingExit;
    setLeaveBusy(true);
    setLeaveError(null);
    try {
      const res = await handleSaveAll();
      if (res?.ok) {
        executePendingExit(target);
      } else {
        setLeaveError(res?.error || 'Could not save settings. Please try again.');
      }
    } finally {
      setLeaveBusy(false);
    }
  };

  if (!user) return <div className="muted">Loading account...</div>;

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

  const preferredColorIndex = user?.preferredUsernameColorIndex ?? user?.preferred_username_color_index ?? null;
  const colorIndex = getUsernameColorIndex(user.username, { preferredColorIndex });

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
      {section === 'account' ? (
        <div className="stack" style={{ gap: '16px', width: '100%' }}>
          <SettingsCard
            title="Identity & Security"
            subtitle="Sign-in info, contact details, and password."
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
                      <span style={{ color: '#7fffd4', fontSize: '12px', fontWeight: 600 }}>Connected</span>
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
            <div className="account-action-pair">
              <SecondaryButton onClick={() => setOpenPanel('editContact')} style={{ width: '100%', textAlign: 'center' }}>Edit contact info</SecondaryButton>
              <SecondaryButton onClick={() => setOpenPanel('changePassword')} style={{ width: '100%', textAlign: 'center' }}>Change password</SecondaryButton>
            </div>
          </SettingsCard>
        </div>
      ) : null}

      {/* THEMES & UI TAB (stays mounted hidden when on other tabs so unsaved studio drafts persist) */}
      <div style={{ display: section === 'ui' ? 'block' : 'none' }}>
        <section id="theme-studio" className="card errl-studio-card" aria-label="Themes and UI">
          <ForumStyleControls
            user={user}
            mode="full"
            hideSaveBar={true}
            controllerRef={studioControllerRef}
            onDirtyChange={setStudioDirtyState}
          />
        </section>
      </div>

      {section === 'settings' ? (
        <div className="stack" style={{ gap: '16px', width: '100%' }}>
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

          <section className="card errl-nav-pref-row" aria-label="Navigation settings">
            <span className="errl-nav-pref-row__label">
              Default landing page
            </span>
            <ErrlSelect
              id="account-default-landing"
              className="errl-select--inline errl-nav-pref-row__select"
              ariaLabel="Default landing page"
              value={landingDraft}
              options={[
                { value: 'feed', label: 'Feed (Default)' },
                { value: 'home', label: 'Home' },
              ]}
              onChange={(val) => setLandingDraft(val)}
            />
          </section>

          <SettingsCard
            title="Touch & Scroll Comfort"
            subtitle="Applies on phones, tablets, and touch screens."
          >
            <label className="errl-studio-list-row" style={{ cursor: 'pointer', padding: '4px 0' }}>
              <span>Lock sliders while scrolling</span>
              <input
                type="checkbox"
                className="errl-studio-check__input"
                checked={mobileSliderLockEnabled}
                onChange={(e) => setMobileSliderLockEnabled(e.target.checked)}
              />
            </label>
            <p className="errl-studio-pref-help" style={{ marginTop: '4px' }}>
              Prevents accidental taps or drags while scrolling. Tap Edit or tap a card to unlock.
            </p>
          </SettingsCard>

          {/* EXPERIMENTAL FEATURES (collapsed by default) */}
          <details className="card errl-experimental-card" style={{ marginTop: 0 }} aria-label="Experimental features">
        <summary className="errl-experimental-card__summary">
          <span className="errl-experimental-card__title-wrap">
            <span className="errl-studio-accordion__chevron" aria-hidden="true" />
            <span className="errl-experimental-card__title">Experimental Features</span>
          </span>
          <span className={`errl-experimental-card__badge${boomboxDraft.enabled ? ' is-on' : ''}`}>
            {boomboxDraft.enabled ? 'Boombox On' : 'Beta'}
          </span>
        </summary>
        <div className="errl-experimental-card__body">
          <section className={`errl-boombox-card errl-boombox-card--nested${boomboxDraft.enabled ? ' is-active' : ''}`} aria-label="Errl Boombox settings">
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
                label={boomboxDraft.enabled ? 'Enabled' : 'Enable'}
                checked={boomboxDraft.enabled}
                onChange={handleBoomboxToggle}
                className="errl-boombox-card__toggle"
              />
            </div>

            {boomboxDraft.enabled ? (
              <StudioAccordion
                summary="Audio Wave Border"
                badge={boomboxDraft.waveEnabled ? 'On' : 'Off'}
                className="errl-boombox-card__wave"
              >
                <div className="errl-studio-stack">
                  <div className="errl-studio-check-grid">
                    <StudioCheckbox
                      id="studio-boombox-wave"
                      label="Enable wave border"
                      checked={boomboxDraft.waveEnabled}
                      onChange={handleWaveEnabled}
                    />
                    <StudioCheckbox
                      id="studio-boombox-corners"
                      label="Pulse corners"
                      checked={Boolean(boomboxDraft.waveOpts.pulseCorners)}
                      disabled={!boomboxDraft.waveEnabled}
                      onChange={(checked) => patchWaveOpts({ pulseCorners: checked })}
                    />
                  </div>
                  <div className="errl-studio-stack">
                    <div className="errl-studio-field errl-studio-field--inline">
                      <span>Style</span>
                      <PaletteChips
                        options={[
                          { value: 'neon', label: 'Neon', stops: ['#00f5d4', '#818cf8', '#ff2e97'] },
                          { value: 'rainbow', label: 'Rainbow', stops: ['#ff3b7c', '#fbbf24', '#4ade80', '#22d3ee', '#818cf8', '#e879f9'] },
                          { value: 'heat', label: 'Heat', stops: ['#f97316', '#ef4444', '#fbbf24'] },
                          { value: 'color', label: 'Custom', color: boomboxDraft.waveOpts.color || '#ec4899' },
                        ]}
                        value={boomboxDraft.waveOpts.style || 'neon'}
                        disabled={!boomboxDraft.waveEnabled}
                        onSelect={(v) => patchWaveOpts({ style: v })}
                        ariaLabel="Wave border style"
                      />
                    </div>
                    <div className="errl-studio-field errl-studio-field--inline">
                      <span>Shape</span>
                      <SegmentedPills
                        options={WAVE_SHAPE_OPTIONS}
                        value={boomboxDraft.waveOpts.shape || 'sine'}
                        disabled={!boomboxDraft.waveEnabled}
                        onSelect={(v) => patchWaveOpts({ shape: v })}
                        ariaLabel="Wave border shape"
                      />
                    </div>
                    <div className="errl-studio-field errl-studio-field--inline">
                      <span>Band</span>
                      <SegmentedPills
                        options={WAVE_BAND_OPTIONS}
                        value={boomboxDraft.waveOpts.band || 'mid'}
                        disabled={!boomboxDraft.waveEnabled}
                        onSelect={(v) => patchWaveOpts({ band: v })}
                        ariaLabel="Wave border band"
                      />
                    </div>
                  </div>
                  {boomboxDraft.waveOpts.style === 'color' ? (
                    <label className="errl-studio-inline-color">
                      <span>Wave color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={boomboxDraft.waveOpts.color || '#ec4899'}
                        disabled={!boomboxDraft.waveEnabled}
                        onChange={(e) => patchWaveOpts({ color: e.target.value })}
                      />
                    </label>
                  ) : null}
                  <MobileSliderLockGroup label="Wave sliders">
                  <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                    <StudioStepSlider
                      id="studio-wave-gain"
                      label="Gain"
                      value={boomboxDraft.waveOpts.gain}
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#e879f9"
                      disabled={!boomboxDraft.waveEnabled}
                      onChange={(v) => patchWaveOpts({ gain: v })}
                    />
                    <StudioStepSlider
                      id="studio-wave-freq"
                      label="Freq"
                      value={boomboxDraft.waveOpts.freq}
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#34e1ff"
                      disabled={!boomboxDraft.waveEnabled}
                      onChange={(v) => patchWaveOpts({ freq: v })}
                    />
                    <StudioStepSlider
                      id="studio-wave-width"
                      label="Width"
                      value={boomboxDraft.waveOpts.thickness}
                      min={1}
                      max={5}
                      step={0.5}
                      formatValue={(v) => `${v.toFixed(1)}px`}
                      accentColor="#00f5a0"
                      disabled={!boomboxDraft.waveEnabled}
                      onChange={(v) => patchWaveOpts({ thickness: v })}
                    />
                  </div>
                  </MobileSliderLockGroup>
                </div>
              </StudioAccordion>
            ) : (
              <p className="errl-boombox-card__hint">Turn on to summon the draggable player and unlock its Audio Wave Border controls.</p>
            )}
          </section>
        </div>
      </details>
        </div>
      ) : null}

      {/* Unified persistent footer: Sign out (on Account), dirty Save bar (any tab), or status confirmation */}
      {(hasPageDirty || hasStatusFeedback || section === 'account') ? (
      <div
        className={`errl-account-footer${hasPageDirty ? ' is-dirty' : ''}${!hasPageDirty && hasStatusFeedback ? ` is-feedback is-feedback--${status.type}` : ''}`}
        role="region"
        aria-label={hasPageDirty ? 'Unsaved settings changes' : hasStatusFeedback ? 'Settings status' : 'Account actions'}
      >
        {hasPageDirty ? (
          <>
            <div className="errl-studio-savebar__info">
              <span className="errl-studio-savebar__dot" aria-hidden="true" />
              <div>
                <strong>
                  {totalDirtyCount} unsaved {totalDirtyCount === 1 ? 'change' : 'changes'}
                </strong>
                {status.type === 'error' && status.message ? (
                  <span className="errl-account-footer__inline-error" role="alert">
                    {status.message}
                  </span>
                ) : (
                  <span className="errl-studio-savebar__hint">
                    Save before leaving or changes will be lost.
                  </span>
                )}
              </div>
            </div>
            <div className="errl-studio-savebar__actions">
              <button
                type="button"
                className="errl-studio-reset-btn"
                onClick={handleDiscardAll}
                disabled={anySaving}
              >
                Discard
              </button>
              <button
                type="button"
                className="errl-studio-save-btn"
                onClick={() => handleSaveAll()}
                disabled={anySaving}
              >
                {anySaving ? 'Saving…' : 'Save changes'}
              </button>
              {section === 'account' ? (
                <>
                  <span className="errl-account-footer__sep" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => {
                      setLeaveError(null);
                      setPendingExit({ kind: 'callback', onProceed: handleSignOut });
                    }}
                    className="errl-signout-btn errl-signout-btn--compact"
                    disabled={anySaving}
                  >
                    Sign out
                  </button>
                </>
              ) : null}
            </div>
          </>
        ) : hasStatusFeedback ? (
          <>
            <div
              className={`errl-account-footer__feedback is-${status.type}`}
              role={status.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              <span className="errl-account-footer__icon" aria-hidden="true">
                {status.type === 'error' ? '!' : status.type === 'info' ? 'i' : '✓'}
              </span>
              <strong>{status.message}</strong>
            </div>
            <div className="errl-studio-savebar__actions">
              <button
                type="button"
                className="errl-studio-reset-btn errl-account-footer__dismiss"
                onClick={clearAccountStatus}
                aria-label="Dismiss status message"
              >
                Dismiss
              </button>
              {section === 'account' ? (
                <>
                  <span className="errl-account-footer__sep" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="errl-signout-btn errl-signout-btn--compact"
                  >
                    Sign out
                  </button>
                </>
              ) : null}
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={handleSignOut}
            className="errl-signout-btn"
          >
            Sign out
          </button>
        )}
      </div>
      ) : null}

      {/* Native leave-page confirmation modal */}
      <dialog
        ref={leaveDialogRef}
        className="errl-leave-dialog"
        aria-labelledby="errl-leave-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          handleStay();
        }}
      >
        <h3 id="errl-leave-dialog-title" className="errl-leave-dialog__title">
          Unsaved settings
        </h3>
        <p className="errl-leave-dialog__body">
          You have unsaved changes. Save before leaving, or your changes will be lost.
        </p>
        {leaveError ? (
          <div className="errl-studio-notice is-error" role="alert">
            {leaveError}
          </div>
        ) : null}
        <div className="errl-leave-dialog__actions">
          <button
            type="button"
            className="errl-studio-reset-btn"
            onClick={handleStay}
            disabled={leaveBusy}
          >
            Stay
          </button>
          <button
            type="button"
            className="errl-studio-reset-btn errl-studio-reset-btn--danger"
            onClick={handleDiscardAndLeave}
            disabled={leaveBusy}
          >
            Discard &amp; leave
          </button>
          <button
            type="button"
            className="errl-studio-save-btn"
            onClick={handleSaveAndLeave}
            disabled={leaveBusy}
          >
            {leaveBusy ? 'Saving…' : 'Save & leave'}
          </button>
        </div>
      </dialog>

      {/* Sheets */}
      <EditSheet open={openPanel === 'editContact'} title="Edit contact info" onClose={() => setOpenPanel('none')} dirty={contactDirty}>
        <ContactEditor
          draft={contactDraft}
          onChange={setContactDraft}
          saving={saving}
          onSave={handleSaveContact}
          googleLinked={googleLinked}
          hasLocalPassword={hasLocalPassword}
          onDisconnectGoogle={() => setConfirmUnlinkGoogle(true)}
        />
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
      <DeleteConfirmModal
        isOpen={confirmUnlinkGoogle}
        onClose={() => setConfirmUnlinkGoogle(false)}
        onConfirm={handleDisconnectGoogle}
        title="Disconnect Google Sign-In?"
        message="You will need your username/email and password to sign in until you reconnect Google."
        confirmLabel="Disconnect"
        busy={saving}
      />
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
      `}</style>
    </div>
  );
}
