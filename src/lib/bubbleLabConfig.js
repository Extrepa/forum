/**
 * Bubble Lab catalogs, defaults, normalizer, and compact cookie serializer for forum.errl.wtf.
 * Mirrors errl-portal/src/apps/landing/scripts/landing/bubble-lab-config.js so both sites
 * share identical preset IDs, forms, fills, finishes, palettes, and compact `errl_fx_v1.bl` shape.
 */

export const PALETTES = {
  'soap-pearl': {
    id: 'soap-pearl',
    name: 'Soap Pearl',
    colors: ['#f6d4df', '#b8e8ff', '#d5b9f7', '#ffe2b8'],
    glow: 'rgba(184, 212, 255, 0.55)',
    rimHighlight: 'rgba(255, 255, 255, 0.92)',
    textColor: '#1b1d2e',
  },
  'petrol-slick': {
    id: 'petrol-slick',
    name: 'Petrol Slick',
    colors: ['#2dd4bf', '#818cf8', '#e879f9', '#fbbf24'],
    glow: 'rgba(45, 212, 191, 0.45)',
    rimHighlight: 'rgba(153, 246, 228, 0.9)',
    textColor: '#f4f7fb',
  },
  biolume: {
    id: 'biolume',
    name: 'Biolume',
    colors: ['#38bdf8', '#34d399', '#a78bfa', '#67e8f9'],
    glow: 'rgba(56, 189, 248, 0.52)',
    rimHighlight: 'rgba(207, 250, 254, 0.95)',
    textColor: '#ecfeff',
  },
  'prism-opal': {
    id: 'prism-opal',
    name: 'Prism Opal',
    colors: ['#fbcfe8', '#bae6fd', '#fde68a', '#ddd6fe'],
    glow: 'rgba(251, 207, 232, 0.5)',
    rimHighlight: 'rgba(255, 255, 255, 0.96)',
    textColor: '#251a2e',
  },
  'amber-lava': {
    id: 'amber-lava',
    name: 'Amber Lava',
    colors: ['#fb923c', '#f43f5e', '#facc15', '#c084fc'],
    glow: 'rgba(251, 146, 60, 0.48)',
    rimHighlight: 'rgba(254, 240, 138, 0.95)',
    textColor: '#fff7ed',
  },
  'mono-glass': {
    id: 'mono-glass',
    name: 'Chrome Glass',
    colors: ['#f8fafc', '#cbd5e1', '#94a3b8', '#e2e8f0'],
    glow: 'rgba(226, 232, 240, 0.42)',
    rimHighlight: 'rgba(255, 255, 255, 0.98)',
    textColor: '#141b29',
  },
  'aurora-borealis': {
    id: 'aurora-borealis',
    name: 'Aurora',
    colors: ['#4ade80', '#22d3ee', '#818cf8', '#f472b6'],
    glow: 'rgba(74, 222, 128, 0.44)',
    rimHighlight: 'rgba(220, 252, 231, 0.95)',
    textColor: '#f0fdf4',
  },
  'sunset-sherbet': {
    id: 'sunset-sherbet',
    name: 'Sherbet',
    colors: ['#fdba74', '#fb7185', '#fde047', '#c4b5fd'],
    glow: 'rgba(251, 113, 133, 0.48)',
    rimHighlight: 'rgba(255, 251, 235, 0.95)',
    textColor: '#2a1622',
  },
  'acid-rave': {
    id: 'acid-rave',
    name: 'Acid Pop',
    colors: ['#a3e635', '#22d3ee', '#f43f5e', '#d946ef'],
    glow: 'rgba(163, 230, 53, 0.46)',
    rimHighlight: 'rgba(236, 252, 203, 0.96)',
    textColor: '#f7fee7',
  },
  'abyss-jade': {
    id: 'abyss-jade',
    name: 'Abyss Jade',
    colors: ['#6ee7b7', '#06b6d4', '#3b82f6', '#a7f3d0'],
    glow: 'rgba(110, 231, 183, 0.44)',
    rimHighlight: 'rgba(209, 250, 229, 0.94)',
    textColor: '#ecfdf5',
  },
  'copper-patina': {
    id: 'copper-patina',
    name: 'Copper Patina',
    colors: ['#5eead4', '#f59e0b', '#d97706', '#99f6e4'],
    glow: 'rgba(245, 158, 11, 0.42)',
    rimHighlight: 'rgba(254, 243, 199, 0.94)',
    textColor: '#fffbeb',
  },
  'cotton-candy': {
    id: 'cotton-candy',
    name: 'Cotton Cloud',
    colors: ['#93c5fd', '#f9a8d4', '#ddd6fe', '#a7f3d0'],
    glow: 'rgba(249, 168, 212, 0.5)',
    rimHighlight: 'rgba(255, 255, 255, 0.96)',
    textColor: '#1f1c32',
  },
};

export const PALETTE_IDS = Object.keys(PALETTES);

export const BUBBLE_FORMS = [
  { id: 'spheres', name: 'Spheres', description: 'Glossy 3D specular bubbles' },
  { id: 'rings', name: 'Oil Rings', description: 'Hollow thin-film halos' },
  { id: 'double-ring', name: 'Double Halo', description: 'Concentric dual oil rings' },
  { id: 'blobs', name: 'Lava Blobs', description: 'Organic squishing droplets' },
  { id: 'droplet', name: 'Tear Drops', description: 'Tapered liquid drops' },
  { id: 'hex', name: 'Hex Prism', description: 'Faceted liquid crystals' },
  { id: 'capsules', name: 'Capsules', description: 'Pill beads with micro-drops' },
  { id: 'jelly', name: 'Drip Bells', description: 'Pulsing jellyfish-drip bells' },
];

export const FILL_STYLES = [
  { id: 'hollow', name: 'Clear Glass', description: 'Open translucent center' },
  { id: 'gradient', name: 'Pearl Wash', description: 'Soft two-tone radial fill' },
  { id: 'swirl', name: 'Oil Swirl', description: 'Spinning marbled ribbons' },
  { id: 'stipple', name: 'Stardust', description: 'Floating glitter specks' },
  { id: 'stripe', name: 'Prism Band', description: 'Diagonal sheen stripes' },
  { id: 'rings-inside', name: 'Inner Echo', description: 'Concentric pulsing ripples' },
  { id: 'caustic', name: 'Light Web', description: 'Refracted caustic arcs' },
  { id: 'errl-avatar', name: 'Errl Avatar', description: 'Errl face avatar inside' },
];

export const BUBBLE_FINISHES = [
  { id: 'thin-film', name: 'Thin Film', description: 'Clear hollow rainbow rim' },
  { id: 'frosted-pearl', name: 'Frosted Pearl', description: 'Soft milky gradient orb' },
  { id: 'chrome-mercury', name: 'Chrome', description: 'Liquid silver horizon' },
  { id: 'outline-ink', name: 'Line Ink', description: 'Crisp tinted ink rim' },
];

export const BLEND_MODES = [
  { id: 'source-over', name: 'Normal' },
  { id: 'screen', name: 'Screen' },
  { id: 'lighter', name: 'Additive Glow' },
  { id: 'overlay', name: 'Overlay' },
];

export const LAB_INTERACTION_MODES = [
  { id: 'ambient', name: 'Ambient (Default)', description: 'Gentle drift, pointer pull & tap ripples' },
  { id: 'fling', name: 'Fling & Pop', description: 'Sweep to sling bubbles; tap to burst' },
  { id: 'repel', name: 'Repel Wake', description: 'Cursor parts rising bubbles smoothly' },
  { id: 'zero-g', name: 'Zero-G Float', description: 'Suspend and lazily drift in space' },
  { id: 'rain', name: 'Oil Rain', description: 'Slow downward cascade' },
];

export const BACKDROPS = [
  {
    id: 'portal-default',
    name: 'Portal Default',
    cssBackground: 'transparent',
    stars: true,
  },
  {
    id: 'midnight-stars',
    name: 'Midnight Void',
    cssBackground: 'radial-gradient(ellipse at 50% 42%, #131126 0%, #080711 52%, #040409 100%)',
    stars: true,
  },
  {
    id: 'deep-abyss',
    name: 'Deep Abyss',
    cssBackground: 'radial-gradient(ellipse at 50% 38%, #0a1f2e 0%, #050d18 55%, #03060c 100%)',
    stars: true,
  },
  {
    id: 'twilight-plum',
    name: 'Twilight Plum',
    cssBackground: 'radial-gradient(ellipse at 52% 46%, #1f1128 0%, #0d0816 55%, #05030a 100%)',
    stars: true,
  },
  {
    id: 'pure-ink',
    name: 'Pure Ink',
    cssBackground: 'linear-gradient(180deg, #06060b 0%, #030306 100%)',
    stars: false,
  },
];

export const QUICK_COMBOS = [
  {
    id: 'errl-classic',
    name: 'errl.wtf Classic',
    summary: 'Pastel soap pearl with subtle oil halos',
    config: {
      form: 'rings',
      activeForms: ['rings'],
      mixForms: false,
      fillStyle: 'hollow',
      activeFills: ['hollow'],
      blendFills: false,
      finish: 'frosted-pearl',
      activeFinishes: ['frosted-pearl'],
      mixFinishes: false,
      palette: 'soap-pearl',
      activePalettes: ['soap-pearl'],
      mixPalettes: false,
      interaction: 'ambient',
      backdrop: 'portal-default',
      blendMode: 'screen',
      riseSpeed: 0.7,
      count: 28,
      scale: 1.0,
      wobble: 0.75,
      sheen: 1.05,
      opacity: 0.7,
      sizeVariance: 0.85,
      rimThickness: 1.25,
      blur: 0,
      colorShift: 0.25,
      trail: 0.2,
    },
  },
  {
    id: 'marbled-lava',
    name: 'Marbled Lava',
    summary: 'Swirling oil blobs over twilight plum',
    config: {
      form: 'blobs',
      activeForms: ['blobs'],
      mixForms: false,
      fillStyle: 'swirl',
      activeFills: ['swirl'],
      blendFills: false,
      finish: 'frosted-pearl',
      activeFinishes: ['frosted-pearl'],
      mixFinishes: false,
      palette: 'amber-lava',
      activePalettes: ['amber-lava'],
      mixPalettes: false,
      interaction: 'ambient',
      backdrop: 'twilight-plum',
      blendMode: 'screen',
      riseSpeed: 0.8,
      count: 34,
      scale: 1.2,
      wobble: 1.35,
      sheen: 1.3,
      opacity: 0.82,
      sizeVariance: 1.0,
      rimThickness: 1.2,
      blur: 0,
      colorShift: 0.35,
      trail: 0.45,
    },
  },
  {
    id: 'aurora-snowglobe',
    name: 'Aurora Dust',
    summary: 'Stardust spheres with polar shimmer',
    config: {
      form: 'spheres',
      activeForms: ['spheres'],
      mixForms: false,
      fillStyle: 'stipple',
      activeFills: ['stipple'],
      blendFills: false,
      finish: 'thin-film',
      activeFinishes: ['thin-film'],
      mixFinishes: false,
      palette: 'aurora-borealis',
      activePalettes: ['aurora-borealis'],
      mixPalettes: false,
      interaction: 'zero-g',
      backdrop: 'deep-abyss',
      blendMode: 'lighter',
      riseSpeed: 0.65,
      count: 40,
      scale: 1.15,
      wobble: 0.9,
      sheen: 1.35,
      opacity: 0.76,
      sizeVariance: 1.25,
      rimThickness: 1.15,
      blur: 0.5,
      colorShift: 0.6,
      trail: 0.25,
    },
  },
  {
    id: 'acid-ribbons',
    name: 'Acid Ribbons',
    summary: 'Prism-striped hex crystals on pure ink',
    config: {
      form: 'hex',
      activeForms: ['hex'],
      mixForms: false,
      fillStyle: 'stripe',
      activeFills: ['stripe'],
      blendFills: false,
      finish: 'outline-ink',
      activeFinishes: ['outline-ink'],
      mixFinishes: false,
      palette: 'acid-rave',
      activePalettes: ['acid-rave'],
      mixPalettes: false,
      interaction: 'repel',
      backdrop: 'pure-ink',
      blendMode: 'screen',
      riseSpeed: 1.0,
      count: 36,
      scale: 1.05,
      wobble: 1.1,
      sheen: 1.4,
      opacity: 0.88,
      sizeVariance: 0.95,
      rimThickness: 1.4,
      blur: 0,
      colorShift: 0.9,
      trail: 0.5,
    },
  },
  {
    id: 'sherbet-echo',
    name: 'Sherbet Echo',
    summary: 'Concentric ripples inside peach drops',
    config: {
      form: 'droplet',
      activeForms: ['droplet'],
      mixForms: false,
      fillStyle: 'rings-inside',
      activeFills: ['rings-inside'],
      blendFills: false,
      finish: 'thin-film',
      activeFinishes: ['thin-film'],
      mixFinishes: false,
      palette: 'sunset-sherbet',
      activePalettes: ['sunset-sherbet'],
      mixPalettes: false,
      interaction: 'ambient',
      backdrop: 'twilight-plum',
      blendMode: 'screen',
      riseSpeed: 0.85,
      count: 32,
      scale: 1.15,
      wobble: 1.0,
      sheen: 1.25,
      opacity: 0.82,
      sizeVariance: 1.1,
      rimThickness: 1.3,
      blur: 0,
      colorShift: 0.4,
      trail: 0.6,
    },
  },
  {
    id: 'bokeh-prism',
    name: 'Bokeh Caustic',
    summary: 'Softened underwater light webs',
    config: {
      form: 'spheres',
      activeForms: ['spheres'],
      mixForms: false,
      fillStyle: 'caustic',
      activeFills: ['caustic'],
      blendFills: false,
      finish: 'thin-film',
      activeFinishes: ['thin-film'],
      mixFinishes: false,
      palette: 'abyss-jade',
      activePalettes: ['abyss-jade'],
      mixPalettes: false,
      interaction: 'zero-g',
      backdrop: 'deep-abyss',
      blendMode: 'lighter',
      riseSpeed: 0.6,
      count: 42,
      scale: 1.28,
      wobble: 0.85,
      sheen: 1.4,
      opacity: 0.66,
      sizeVariance: 1.3,
      rimThickness: 1.35,
      blur: 2.5,
      colorShift: 0.8,
      trail: 0.2,
    },
  },
];

const VALID_FORMS = new Set(BUBBLE_FORMS.map((f) => f.id));
const VALID_FILLS = new Set(FILL_STYLES.map((f) => f.id));
const VALID_FINISHES = new Set(BUBBLE_FINISHES.map((f) => f.id));
const VALID_BLENDS = new Set(BLEND_MODES.map((b) => b.id));
const VALID_INTERACTIONS = new Set(LAB_INTERACTION_MODES.map((m) => m.id));
const VALID_BACKDROPS = new Set(BACKDROPS.map((b) => b.id));

export const DEFAULT_BUBBLE_LAB_CONFIG = Object.freeze({
  enabled: true,
  form: 'spheres',
  activeForms: ['spheres'],
  mixForms: false,
  fillStyle: 'hollow',
  activeFills: ['hollow'],
  blendFills: false,
  avatarFrequency: 0,
  avatarSource: 'user',
  includeCommunityAvatars: false,
  finish: 'thin-film',
  activeFinishes: ['thin-film'],
  mixFinishes: false,
  palette: 'soap-pearl',
  activePalettes: ['soap-pearl'],
  mixPalettes: false,
  interaction: 'ambient',
  backdrop: 'portal-default',
  blendMode: 'screen',
  riseSpeed: 0.35,
  count: 14,
  scale: 1.0,
  wobble: 0.35,
  wobbleFreq: 1.0,
  minSize: 14,
  maxSize: 36,
  sizePulseHz: 0,
  jumboPct: 0,
  jumboScale: 1.85,
  attract: true,
  attractIntensity: 0.6,
  ripples: true,
  rippleIntensity: 1.0,
  sheen: 1.05,
  opacity: 0.52,
  sizeVariance: 0.85,
  rimThickness: 1.15,
  blur: 0,
  colorShift: 0.25,
  trail: 0,
});

function numIn(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeBubbleLabConfig(raw) {
  const d = DEFAULT_BUBBLE_LAB_CONFIG;
  const src = raw && typeof raw === 'object' ? raw : {};

  const activeFills = Array.isArray(src.activeFills)
    ? src.activeFills.filter((f) => VALID_FILLS.has(f))
    : [];
  const fillStyle = VALID_FILLS.has(src.fillStyle) ? src.fillStyle : (activeFills[0] || d.fillStyle);
  const finalFills = activeFills.length > 0 ? activeFills : [fillStyle];

  const activeForms = Array.isArray(src.activeForms)
    ? src.activeForms.filter((f) => VALID_FORMS.has(f))
    : [];
  const form = VALID_FORMS.has(src.form) ? src.form : (activeForms[0] || d.form);
  const finalForms = activeForms.length > 0 ? activeForms : [form];

  const activeFinishes = Array.isArray(src.activeFinishes)
    ? src.activeFinishes.filter((f) => VALID_FINISHES.has(f))
    : [];
  const finish = VALID_FINISHES.has(src.finish) ? src.finish : (activeFinishes[0] || d.finish);
  const finalFinishes = activeFinishes.length > 0 ? activeFinishes : [finish];

  const activePalettes = Array.isArray(src.activePalettes)
    ? src.activePalettes.filter((p) => Boolean(PALETTES[p]))
    : [];
  const palette = PALETTES[src.palette] ? src.palette : (activePalettes[0] || d.palette);
  const finalPalettes = activePalettes.length > 0 ? activePalettes : [palette];

  const minSize = Math.round(numIn(src.minSize, d.minSize, 8, 48));
  const maxSize = Math.round(Math.max(minSize + 4, numIn(src.maxSize, d.maxSize, 16, 72)));

  return {
    enabled: true,
    form,
    activeForms: finalForms,
    mixForms: Boolean(src.mixForms),
    fillStyle,
    activeFills: finalFills,
    blendFills: src.blendFills !== undefined ? Boolean(src.blendFills) : d.blendFills,
    avatarFrequency: numIn(src.avatarFrequency, d.avatarFrequency, 0, 1),
    avatarSource: src.avatarSource === 'canonical' ? 'canonical' : 'user',
    includeCommunityAvatars: Boolean(src.includeCommunityAvatars),
    finish,
    activeFinishes: finalFinishes,
    mixFinishes: Boolean(src.mixFinishes),
    palette,
    activePalettes: finalPalettes,
    mixPalettes: Boolean(src.mixPalettes),
    interaction: VALID_INTERACTIONS.has(src.interaction) ? src.interaction : d.interaction,
    backdrop: VALID_BACKDROPS.has(src.backdrop) ? src.backdrop : d.backdrop,
    blendMode: VALID_BLENDS.has(src.blendMode) ? src.blendMode : d.blendMode,
    riseSpeed: numIn(src.riseSpeed, d.riseSpeed, 0, 2.6),
    count: Math.round(numIn(src.count, d.count, 8, 42)),
    scale: numIn(src.scale, d.scale, 0.5, 1.85),
    wobble: numIn(src.wobble, d.wobble, 0, 2.0),
    wobbleFreq: numIn(src.wobbleFreq, d.wobbleFreq, 0.1, 2.5),
    minSize,
    maxSize,
    sizePulseHz: numIn(src.sizePulseHz, d.sizePulseHz, 0, 1.5),
    jumboPct: numIn(src.jumboPct, d.jumboPct, 0, 0.5),
    jumboScale: numIn(src.jumboScale, d.jumboScale, 1.0, 2.4),
    attract: src.attract !== undefined ? Boolean(src.attract) : d.attract,
    attractIntensity: numIn(src.attractIntensity, d.attractIntensity, 0, 1.8),
    ripples: src.ripples !== undefined ? Boolean(src.ripples) : d.ripples,
    rippleIntensity: numIn(src.rippleIntensity, d.rippleIntensity, 0, 1.8),
    sheen: numIn(src.sheen, d.sheen, 0.25, 1.6),
    opacity: numIn(src.opacity, d.opacity, 0.2, 1.0),
    sizeVariance: numIn(src.sizeVariance, d.sizeVariance, 0, 1.5),
    rimThickness: numIn(src.rimThickness, d.rimThickness, 0.5, 3.0),
    blur: numIn(src.blur, d.blur, 0, 10),
    colorShift: numIn(src.colorShift, d.colorShift, 0, 2.2),
    trail: numIn(src.trail, d.trail, 0, 1.0),
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function serializeCompactBubbleLab(raw) {
  const c = normalizeBubbleLabConfig(raw);
  const out = {
    f: c.form,
    mf: c.mixForms ? 1 : 0,
    fi: c.fillStyle,
    bf: c.blendFills ? 1 : 0,
    fn: c.finish,
    mfn: c.mixFinishes ? 1 : 0,
    p: c.palette,
    mp: c.mixPalettes ? 1 : 0,
    im: c.interaction,
    bd: c.backdrop,
    bm: c.blendMode,
    c: c.count,
    sc: round2(c.scale),
    sp: round2(c.riseSpeed),
    wb: round2(c.wobble),
    op: round2(c.opacity),
    rm: round2(c.rimThickness),
    sh: round2(c.sheen),
    cs: round2(c.colorShift),
    tr: round2(c.trail),
    bl: Math.round(c.blur * 10) / 10,
    sv: round2(c.sizeVariance),
    at: c.attract ? 1 : 0,
    rp: c.ripples ? 1 : 0,
    av: c.avatarFrequency > 0.005 ? round2(c.avatarFrequency) : 0,
  };
  if (c.mixForms && c.activeForms.length > 0) out.af = c.activeForms;
  if ((c.blendFills || c.activeFills.length > 1) && c.activeFills.length > 0) out.afi = c.activeFills;
  if (c.mixFinishes && c.activeFinishes.length > 0) out.afn = c.activeFinishes;
  if (c.mixPalettes && c.activePalettes.length > 0) out.ap = c.activePalettes;
  return out;
}

export function deserializeCompactBubbleLab(compact, legacyFx = null) {
  if (compact && typeof compact === 'object') {
    return normalizeBubbleLabConfig({
      form: compact.f,
      activeForms: Array.isArray(compact.af) ? compact.af : (compact.f ? [compact.f] : undefined),
      mixForms: Boolean(compact.mf),
      fillStyle: compact.fi,
      activeFills: Array.isArray(compact.afi) ? compact.afi : (compact.fi ? [compact.fi] : undefined),
      blendFills: Boolean(compact.bf),
      finish: compact.fn,
      activeFinishes: Array.isArray(compact.afn) ? compact.afn : (compact.fn ? [compact.fn] : undefined),
      mixFinishes: Boolean(compact.mfn),
      palette: compact.p,
      activePalettes: Array.isArray(compact.ap) ? compact.ap : (compact.p ? [compact.p] : undefined),
      mixPalettes: Boolean(compact.mp),
      interaction: compact.im,
      backdrop: compact.bd,
      blendMode: compact.bm,
      count: compact.c,
      scale: compact.sc,
      riseSpeed: compact.sp,
      wobble: compact.wb,
      opacity: compact.op,
      rimThickness: compact.rm,
      sheen: compact.sh,
      colorShift: compact.cs,
      trail: compact.tr,
      blur: compact.bl,
      sizeVariance: compact.sv,
      attract: compact.at !== undefined ? compact.at !== 0 : undefined,
      ripples: compact.rp !== undefined ? compact.rp !== 0 : undefined,
      avatarFrequency: compact.av,
    });
  }
  if (legacyFx && typeof legacyFx === 'object') {
    const rbMode = legacyFx.rbMode ?? legacyFx.rbm;
    const rbDensity = Number(legacyFx.rbDensity ?? legacyFx.rbd);
    const rbSpeed = Number(legacyFx.rbSpeed ?? legacyFx.rbs);
    const rbAlpha = Number(legacyFx.rbAlpha ?? legacyFx.rba);
    const rbWobble = Number(legacyFx.rbWobble ?? legacyFx.rbw);
    return normalizeBubbleLabConfig({
      interaction: (rbMode === 'pop' || rbMode === 'classic') ? 'fling' : 'ambient',
      count: Number.isFinite(rbDensity) ? Math.round(26 * rbDensity) : DEFAULT_BUBBLE_LAB_CONFIG.count,
      riseSpeed: Number.isFinite(rbSpeed) ? rbSpeed : DEFAULT_BUBBLE_LAB_CONFIG.riseSpeed,
      opacity: Number.isFinite(rbAlpha) ? rbAlpha : DEFAULT_BUBBLE_LAB_CONFIG.opacity,
      wobble: Number.isFinite(rbWobble) ? rbWobble : DEFAULT_BUBBLE_LAB_CONFIG.wobble,
      attract: legacyFx.rbAttract !== undefined ? Boolean(legacyFx.rbAttract) : legacyFx.rbat !== 0,
      ripples: legacyFx.rbRipples !== undefined ? Boolean(legacyFx.rbRipples) : legacyFx.rbrip !== 0,
    });
  }
  return { ...DEFAULT_BUBBLE_LAB_CONFIG };
}

export function bubbleLabEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  return JSON.stringify(normalizeBubbleLabConfig(a)) === JSON.stringify(normalizeBubbleLabConfig(b));
}

export function findMatchingQuickComboId(bl) {
  if (!bl) return '';
  for (const combo of QUICK_COMBOS) {
    const cc = combo.config;
    if (
      bl.form === cc.form &&
      bl.fillStyle === cc.fillStyle &&
      bl.finish === cc.finish &&
      bl.palette === cc.palette &&
      bl.backdrop === cc.backdrop &&
      !bl.mixForms &&
      !bl.blendFills &&
      !bl.mixFinishes &&
      !bl.mixPalettes
    ) {
      return combo.id;
    }
  }
  return '';
}
