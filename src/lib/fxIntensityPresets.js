import {
  BORDER_FX_EVENT,
  FORUM_BORDER_FX_KEY,
  FORUM_HEADER_SNAKE_KEY,
  readHeaderSnakeEnabled,
} from '../components/ForumBorderFxHost';

export const FX_INTENSITY_KEY = 'errl_fx_intensity_v1';
export const FORUM_PORTAL_FX_KEY = 'errl_forum_portal_fx';

/**
 * Curated Visual Intensity / Performance tiers (ordered fastest -> richest).
 * Each tier coordinates Portal Backdrop/Bubbles, Experimental Border FX, and Header Orbit.
 */
export const FX_INTENSITY_TIERS = [
  {
    id: 'still',
    label: 'Still',
    speedTag: 'Fastest',
    desc: 'Calm static borders, backdrop bubbles & header orbit off. Lowest GPU & battery use.',
    portalBackdrop: false,
    borderFx: 'off',
    headerSnake: false,
  },
  {
    id: 'ambient',
    label: 'Ambient',
    speedTag: 'Balanced',
    desc: 'Cosmic backdrop, rising bubbles, orbiting header Errl/Avatar & Diffraction borders.',
    portalBackdrop: true,
    borderFx: 'diffraction',
    headerSnake: true,
  },
  {
    id: 'pulse',
    label: 'Pulse',
    speedTag: 'Lively',
    desc: 'Backdrop + orbiting header + lively Gradient Jumper borders.',
    portalBackdrop: true,
    borderFx: 'jumper',
    headerSnake: true,
  },
  {
    id: 'overdrive',
    label: 'Overdrive',
    speedTag: 'Max FX',
    desc: 'Full backdrop + Neon Snake card borders + header bubble orbit.',
    portalBackdrop: true,
    borderFx: 'snake-css',
    headerSnake: true,
  },
];

export function detectCurrentIntensityTier() {
  if (typeof window === 'undefined') return 'ambient';
  try {
    const portalFx = window.localStorage.getItem(FORUM_PORTAL_FX_KEY) !== '0';
    const borderFx = window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'diffraction';
    const headerSnake = readHeaderSnakeEnabled();

    if (!portalFx && borderFx === 'off' && !headerSnake) return 'still';
    if (portalFx && borderFx === 'diffraction' && headerSnake) return 'ambient';
    if (portalFx && borderFx === 'jumper' && headerSnake) return 'pulse';
    if (portalFx && borderFx === 'snake-css' && headerSnake) return 'overdrive';
    return 'custom';
  } catch {
    return 'ambient';
  }
}

export function applyIntensityTier(tierId) {
  const tier = FX_INTENSITY_TIERS.find((t) => t.id === tierId);
  if (!tier || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FX_INTENSITY_KEY, tier.id);
    window.localStorage.setItem(FORUM_PORTAL_FX_KEY, tier.portalBackdrop ? '1' : '0');
    window.localStorage.setItem(FORUM_BORDER_FX_KEY, tier.borderFx);
    window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, tier.headerSnake ? '1' : '0');
    document.documentElement.dataset.fxIntensity = tier.id;
    window.dispatchEvent(new Event('errl:fx-changed'));
    window.dispatchEvent(new Event(BORDER_FX_EVENT));
  } catch {
    // ignore storage errors
  }
}
