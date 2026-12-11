import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

const TRACKER_SCRIPT = `(function(){
  if (window.__errlPortalTrackerInit) return;
  window.__errlPortalTrackerInit = true;

  var ENDPOINT = 'https://forum.errl.wtf/api/telemetry/click';
  var COOKIE = 'errl_vid';
  var STORAGE = 'errl_visitor_id';
  var queue = [];

  function readCookie(name) {
    var parts = document.cookie ? document.cookie.split('; ') : [];
    for (var i = 0; i < parts.length; i++) {
      var idx = parts[i].indexOf('=');
      if (idx > 0 && parts[i].slice(0, idx) === name) {
        return decodeURIComponent(parts[i].slice(idx + 1));
      }
    }
    return null;
  }

  function getVisitorId() {
    var id = readCookie(COOKIE);
    if (!id) {
      try { id = localStorage.getItem(STORAGE); } catch (e) {}
    }
    if (!id) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : ('v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));
    }
    var host = location.hostname.toLowerCase();
    var domain = (host === 'errl.wtf' || host.slice(-9) === '.errl.wtf') ? '; Domain=.errl.wtf' : '';
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = COOKIE + '=' + encodeURIComponent(id) + '; Path=/; Max-Age=31536000; SameSite=Lax' + domain + secure;
    try { localStorage.setItem(STORAGE, id); } catch (e) {}
    return id;
  }

  var visitorId = getVisitorId();

  function readLabel(el) {
    if (!el) return null;
    var aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim().slice(0, 240);
    var title = el.getAttribute('title');
    if (title && title.trim()) return title.trim().slice(0, 240);
    var text = (el.textContent || '').replace(/\\s+/g, ' ').trim();
    return text ? text.slice(0, 240) : null;
  }

  function flush() {
    if (!queue.length) return;
    var batch = queue.splice(0, queue.length);
    var body = JSON.stringify({ visitorId: visitorId, source: 'portal', events: batch });
    fetch(ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body,
      keepalive: true
    }).catch(function(){});
  }

  function push(ev) {
    queue.push(ev);
    if (queue.length >= 10) flush(false);
  }

  push({
    eventType: 'pageview',
    path: location.pathname + (location.search || ''),
    href: null,
    tagName: 'page',
    label: (document.title || location.pathname).slice(0, 240),
    createdAt: Date.now()
  });

  document.addEventListener('click', function(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('a,button,summary,[role="button"],input[type="button"],input[type="submit"]');
    if (!el) return;
    push({
      eventType: 'click',
      path: location.pathname + (location.search || ''),
      href: el.href || el.getAttribute('href') || null,
      tagName: el.tagName.toLowerCase(),
      label: readLabel(el),
      createdAt: Date.now()
    });
  }, true);

  setInterval(function(){ flush(false); }, 6000);
  document.addEventListener('visibilitychange', function(){ if (document.hidden) flush(true); });
  window.addEventListener('pagehide', function(){ flush(true); });
})();`;

export async function GET() {
  return new NextResponse(TRACKER_SCRIPT, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
