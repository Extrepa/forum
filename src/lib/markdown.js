import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const renderer = new marked.Renderer();

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function describeErrlPortalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:' || (host !== 'errl.wtf' && host !== 'www.errl.wtf')) {
    return null;
  }

  const path = parsed.pathname.toLowerCase();
  const safeHref = parsed.toString();

  if (path.startsWith('/errl-designer')) {
    const isFace = (parsed.searchParams.get('mode') || '').toLowerCase() === 'face';
    return {
      href: safeHref,
      badge: 'Errl Studio',
      title: isFace ? 'Errl Designer (Face / Avatar)' : 'Errl Designer',
      meta: isFace
        ? 'Customize Errl face & Forum avatar with live Full/Face toggle.'
        : 'Unified full-body & face avatar Errl designer with enamel finishes and Forum sync.',
      cta: 'Open Designer →',
    };
  }

  if (path.startsWith('/studio/svg-colorer')) {
    const hasPreset = /preset=[A-Za-z0-9_-]+/.test(parsed.hash || '');
    return {
      href: safeHref,
      badge: hasPreset ? 'Errl Studio Preset' : 'Errl Studio',
      title: hasPreset ? 'Custom Errl Colorway' : 'SVG Color Customizer',
      meta: hasPreset
        ? 'Interactive saved colorway preset — open to inspect, tweak, or remix.'
        : 'Paint Errl regions, plating finishes, and glowing effects.',
      cta: hasPreset ? 'Open & Remix →' : 'Open Studio →',
    };
  }

  if (path.startsWith('/gallery')) {
    const item = parsed.searchParams.get('item');
    const album = parsed.searchParams.get('album');
    return {
      href: safeHref,
      badge: 'Errl Gallery',
      title: item ? item : album ? `Collection: ${album}` : 'Errl Art Gallery',
      meta: item && album
        ? `Artwork from ${album} on errl.wtf`
        : 'Curated Errl artwork, renders, and collections.',
      cta: 'View in Gallery →',
    };
  }

  if (path.startsWith('/pin-designer-face-only')) {
    return {
      href: safeHref,
      badge: 'Errl Studio',
      title: 'Face Designer',
      meta: 'Customize Errl expressions and face variations.',
      cta: 'Open Tool →',
    };
  }

  if (path.startsWith('/pin-designer')) {
    return {
      href: safeHref,
      badge: 'Errl Studio',
      title: 'Pin Designer',
      meta: 'Interactive Errl enamel pin customizer.',
      cta: 'Open Tool →',
    };
  }

  if (path.startsWith('/studio/shape-madness')) {
    return {
      href: safeHref,
      badge: 'Errl Shader Lab',
      title: 'Shape Madness',
      meta: '32 interactive shader labs & audio-reactive visuals.',
      cta: 'Launch Lab →',
    };
  }

  if (path.startsWith('/studio/math-lab')) {
    return {
      href: safeHref,
      badge: 'Errl Math Lab',
      title: 'Psychedelic Math Lab',
      meta: '100 interactive generative math toys.',
      cta: 'Launch Lab →',
    };
  }

  if (path.startsWith('/studio/limewire-simulator')) {
    return {
      href: safeHref,
      badge: 'Errl Nostalgia',
      title: 'LimeWire Simulator',
      meta: 'Retro 2000s P2P interactive nostalgia toy.',
      cta: 'Launch Toy →',
    };
  }

  if (path.startsWith('/studio/bubble-blitz')) {
    return {
      href: safeHref,
      badge: 'Former Forum Easter Egg',
      title: "Errl's Bubble Blitz",
      meta: 'Interactive neon bubble shooter & gravity foam toy, relocated from the Forum header to Errl Studio.',
      cta: 'Play in Studio →',
    };
  }

  if (path.startsWith('/assets')) {
    return {
      href: safeHref,
      badge: 'Element Vault',
      title: 'Errl Element & UI Vault',
      meta: 'Reusable loaders, Head Coin v4, and CSS UI primitives.',
      cta: 'Browse Vault →',
    };
  }

  if (path.startsWith('/studio')) {
    return {
      href: safeHref,
      badge: 'Errl Studio',
      title: 'Errl Studio Hub',
      meta: 'Interactive tools, customizers, shader labs, and toys.',
      cta: 'Open Studio →',
    };
  }

  return {
    href: safeHref,
    badge: 'Errl Portal',
    title: 'errl.wtf',
    meta: 'Interactive cosmic portal, gallery, and creative studio.',
    cta: 'Open Portal →',
  };
}

// Block extension: standalone errl.wtf URL on its own line renders as a rich portal embed card
const errlEmbedExtension = {
  name: 'errlEmbed',
  level: 'block',
  start(src) {
    return src.search(/^https:\/\/(?:www\.)?errl\.wtf\S*/m);
  },
  tokenizer(src) {
    const rule = /^(https:\/\/(?:www\.)?errl\.wtf[^\s<>]*)(?:\n+|$)/;
    const match = rule.exec(src);
    if (!match) return undefined;
    const info = describeErrlPortalUrl(match[1]);
    if (!info) return undefined;
    return {
      type: 'errlEmbed',
      raw: match[0],
      info,
    };
  },
  renderer(token) {
    const { href, badge, title, meta, cta } = token.info;
    return `<div class="errl-embed-card"><a class="errl-embed-card__link" href="${escapeHtml(href)}"><span class="errl-embed-card__badge">${escapeHtml(badge)}</span><strong class="errl-embed-card__title">${escapeHtml(title)}</strong><span class="errl-embed-card__meta">${escapeHtml(meta)}</span><span class="errl-embed-card__cta">${escapeHtml(cta)}</span></a></div>\n`;
  },
};

// Custom extension for @mentions
const mentionExtension = {
  name: 'mention',
  level: 'inline',
  start(src) { return src.indexOf('@'); },
  tokenizer(src, tokens) {
    const rule = /^@([a-z0-9_]{3,20})\b/i;
    const match = rule.exec(src);
    if (match) {
      const prevToken = tokens.length > 0 ? tokens[tokens.length - 1] : null;
      if (prevToken && prevToken.type === 'text' && !/\s$/.test(prevToken.raw)) {
        return; // Not preceded by whitespace
      }
      return {
        type: 'mention',
        raw: match[0],
        username: match[1]
      };
    }
  },
  renderer(token) {
    return `<a href="/profile/${token.username.toLowerCase()}">@${token.username}</a>`;
  }
};

marked.use({ extensions: [errlEmbedExtension, mentionExtension] });

export function renderMarkdown(input) {
  const raw = marked.parse(String(input || ''), { renderer, breaks: true });
  return sanitizeHtml(raw, {
    allowedTags: [
      'p',
      'br',
      'div',
      'strong',
      'b',
      'em',
      'i',
      'u',
      'mark',
      'span',
      'ul',
      'ol',
      'li',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'blockquote',
      'pre',
      'code',
      'hr',
      'a',
      'img'
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'title', 'loading', 'class'],
      div: ['class'],
      strong: ['class'],
      span: ['class']
    },
    allowedClasses: {
      div: ['errl-embed-card'],
      a: ['errl-embed-card__link'],
      img: ['post-inline-image'],
      strong: ['errl-embed-card__title'],
      span: [
        'text-pink',
        'text-blue',
        'text-green',
        'text-muted',
        'errl-embed-card__badge',
        'errl-embed-card__meta',
        'errl-embed-card__cta'
      ]
    },
    allowedSchemesByTag: {
      img: ['https']
    },
    transformTags: {
      a: (tagName, attribs) => {
        // Only add target="_blank" to external links
        const isInternal = attribs.href && (attribs.href.startsWith('/') || attribs.href.startsWith('#'));
        return {
          tagName: 'a',
          attribs: {
            ...attribs,
            ...(isInternal ? {} : { target: '_blank', rel: 'noopener noreferrer' })
          }
        };
      },
      img: (tagName, attribs) => {
        const src = String(attribs.src || '').trim();
        const isSafe = src.startsWith('/api/media/') || src.startsWith('https://');
        if (!isSafe) {
          return { tagName: 'span', attribs: {}, text: '' };
        }
        return {
          tagName: 'img',
          attribs: {
            src,
            alt: String(attribs.alt || ''),
            ...(attribs.title ? { title: String(attribs.title) } : {}),
            loading: 'lazy',
            class: 'post-inline-image'
          }
        };
      }
    }
  });
}
