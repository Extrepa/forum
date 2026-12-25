import { getCloudflareContext } from '@opennextjs/cloudflare';
import { contentTypeViewPath } from './contentTypes';

async function getEnv() {
  const ctx = await getCloudflareContext({ async: true });
  return ctx?.env || {};
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendEmailResend({ apiKey, from, to, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to,
      subject,
      text,
      html
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend error ${res.status}: ${body || 'request failed'}`);
  }
}

export async function sendPasswordResetEmail({ to, username, resetUrl }) {
  const env = await getEnv();
  const apiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY;
  const from = env.EMAIL_FROM || process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error('Email delivery is not configured yet.');
  }

  const safeUser = escapeHtml(username || 'there');
  const safeUrl = escapeHtml(resetUrl);
  const subject = 'Reset your Errl Forum password';
  const text = `Hi ${username || 'there'},\n\nWe received a request to reset your Errl Forum password.\n\nUse this link within 30 minutes to choose a new password:\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`;
  const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #111827;">
  <p>Hi <strong>${safeUser}</strong>,</p>
  <p>We received a request to reset your Errl Forum password. Click the button below within 30 minutes to choose a new password:</p>
  <p style="margin: 20px 0;">
    <a href="${safeUrl}" style="display: inline-block; padding: 10px 18px; border-radius: 999px; background: #0a2536; color: #34e1ff; text-decoration: none; font-weight: 600;">Reset Password</a>
  </p>
  <p style="font-size: 13px; color: #4b5563;">Or paste this link into your browser:<br /><a href="${safeUrl}">${safeUrl}</a></p>
  <p style="font-size: 13px; color: #6b7280;">If you didn't request this, you can safely ignore this email.</p>
</div>`;

  await sendEmailResend({
    apiKey,
    from,
    to,
    subject,
    text,
    html,
  });
}

async function sendSmsTwilio({ accountSid, authToken, from, to, body }) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const auth = btoa(`${accountSid}:${authToken}`);

  const payload = new URLSearchParams();
  payload.set('From', from);
  payload.set('To', to);
  payload.set('Body', body);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: payload.toString()
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Twilio error ${res.status}: ${text || 'request failed'}`);
  }
}

export async function sendForumReplyOutbound({
  requestUrl,
  recipient,
  actorUsername,
  threadTitle,
  threadId,
  replyBody
}) {
  // Best-effort outbound send. Failures should not break posting.
  const env = await getEnv();

  const baseUrl = String(env.SITE_URL || new URL(requestUrl).origin);
  const link = `${baseUrl}/lobby/${encodeURIComponent(threadId)}`;
  const subject = `New reply from ${actorUsername}: ${threadTitle}`;
  const smsText = `New reply from ${actorUsername}: ${threadTitle}\n${link}`;

  const safeTitle = escapeHtml(threadTitle);
  const safeActor = escapeHtml(actorUsername);
  const safeSnippet = escapeHtml(String(replyBody || '').slice(0, 240));

  const emailText = `New reply from ${actorUsername} on "${threadTitle}".\n\nView it here: ${link}`;
  const emailHtml = `<p><strong>New reply from ${safeActor}</strong> on <strong>${safeTitle}</strong>.</p>
<p>${safeSnippet ? `${safeSnippet}…` : ''}</p>
<p><a href="${escapeHtml(link)}">Open the thread</a></p>`;

  const jobs = [];

  if (recipient?.notify_email_enabled && recipient?.email && env.RESEND_API_KEY && env.EMAIL_FROM) {
    jobs.push(
      sendEmailResend({
        apiKey: env.RESEND_API_KEY,
        from: env.EMAIL_FROM,
        to: recipient.email,
        subject,
        text: emailText,
        html: emailHtml
      }).catch(() => null)
    );
  }

  if (
    recipient?.notify_sms_enabled &&
    recipient?.phone &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM_NUMBER
  ) {
    jobs.push(
      sendSmsTwilio({
        accountSid: env.TWILIO_ACCOUNT_SID,
        authToken: env.TWILIO_AUTH_TOKEN,
        from: env.TWILIO_FROM_NUMBER,
        to: recipient.phone,
        body: smsText
      }).catch(() => null)
    );
  }

  if (!jobs.length) return;
  await Promise.all(jobs);
}

/**
 * Generic outbound notification sender (Email/SMS)
 */
export async function sendOutboundNotification({
  requestUrl,
  recipient,
  actorUsername,
  type, // 'rsvp', 'like', 'update', 'mention', 'reply', 'comment', 'private_message'
  targetType, // 'event', 'post', 'project', 'forum_thread', 'dev_log', 'dm_conversation', etc.
  targetId,
  targetTitle,
  bodySnippet,
  typeEnabled // when false, skip send (e.g. recipient has notify_private_message_enabled off)
}) {
  if (typeEnabled === false) return;

  const env = await getEnv();
  const baseUrl = String(env.SITE_URL || new URL(requestUrl).origin);

  // Build the link based on targetType
  let path;
  if (targetType === 'dm_conversation') {
    path = `/messages?conversation=${encodeURIComponent(targetId)}`;
  } else {
    path = contentTypeViewPath(targetType, { id: targetId }) || `/${targetType}/${targetId}`;
    if (targetType === 'post' && (!path || path === '/posts')) {
      path = `/posts/${targetId}`;
    }
  }

  const link = `${baseUrl}${path}`;

  // Build labels
  const typeLabels = {
    rsvp: 'is attending your event',
    event_invite: 'invited you to an event',
    like: 'liked your post',
    update: 'posted an update to a project',
    mention: 'mentioned you',
    reply: 'replied to you',
    comment: 'commented on your post',
    private_message: 'sent you a message',
    new_content: 'posted new content',
    new_forum_thread: 'started a new thread'
  };
  
  const label = typeLabels[type] || 'sent you a notification';
  const subject = `${actorUsername} ${label}${targetTitle ? `: ${targetTitle}` : ''}`;
  const smsText = `${actorUsername} ${label}${targetTitle ? ` on "${targetTitle}"` : ''}\n${link}`;
  
  const safeActor = escapeHtml(actorUsername);
  const safeTitle = targetTitle ? escapeHtml(targetTitle) : '';
  const safeSnippet = bodySnippet ? escapeHtml(String(bodySnippet).slice(0, 240)) : '';
  
  const emailText = `${actorUsername} ${label}${targetTitle ? ` on "${targetTitle}"` : ''}.\n\nView it here: ${link}`;
  const emailHtml = `
    <p><strong>${safeActor}</strong> ${label}${safeTitle ? ` on <strong>${safeTitle}</strong>` : ''}.</p>
    ${safeSnippet ? `<p style="color: #666; font-style: italic;">"${safeSnippet}…"</p>` : ''}
    <p><a href="${escapeHtml(link)}">View on the site</a></p>
  `;

  const jobs = [];

  if (recipient?.notify_email_enabled && recipient?.email && env.RESEND_API_KEY && env.EMAIL_FROM) {
    jobs.push(
      sendEmailResend({
        apiKey: env.RESEND_API_KEY,
        from: env.EMAIL_FROM,
        to: recipient.email,
        subject,
        text: emailText,
        html: emailHtml
      }).catch(() => null)
    );
  }

  if (
    recipient?.notify_sms_enabled &&
    recipient?.phone &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM_NUMBER
  ) {
    jobs.push(
      sendSmsTwilio({
        accountSid: env.TWILIO_ACCOUNT_SID,
        authToken: env.TWILIO_AUTH_TOKEN,
        from: env.TWILIO_FROM_NUMBER,
        to: recipient.phone,
        body: smsText
      }).catch(() => null)
    );
  }

  if (!jobs.length) return;
  await Promise.all(jobs);
}
