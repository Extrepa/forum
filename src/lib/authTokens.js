import { getCloudflareContext } from '@opennextjs/cloudflare';

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateRandomToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export async function sha256Hex(value) {
  const data = new TextEncoder().encode(String(value || ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function pkceChallengeS256(verifier) {
  const data = new TextEncoder().encode(String(verifier || ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

export async function getAuthEnv() {
  let cfEnv = {};
  try {
    const ctx = await getCloudflareContext({ async: true });
    cfEnv = ctx?.env || {};
  } catch {
    cfEnv = {};
  }
  return {
    SITE_URL: cfEnv.SITE_URL || process.env.SITE_URL || '',
    GOOGLE_CLIENT_ID: cfEnv.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '',
    GOOGLE_CLIENT_SECRET: cfEnv.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '',
    RESEND_API_KEY: cfEnv.RESEND_API_KEY || process.env.RESEND_API_KEY || '',
    EMAIL_FROM: cfEnv.EMAIL_FROM || process.env.EMAIL_FROM || '',
  };
}

export function resolveSiteBaseUrl(requestUrl, configuredSiteUrl) {
  const configured = String(configuredSiteUrl || '').trim().replace(/\/+$/g, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  try {
    return new URL(requestUrl).origin;
  } catch {
    return 'https://forum.errl.wtf';
  }
}
