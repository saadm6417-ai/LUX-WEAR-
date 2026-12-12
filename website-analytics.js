/* LUX WEAR anonymous website analytics.
   Records page views and button/link clicks only. Never reads form fields or personal input. */
(function () {
  'use strict';
  const db = window.luxwearSupabase;
  if (!db || typeof db.from !== 'function') {
    console.warn('LUX WEAR analytics: Supabase is not available; tracking skipped.');
    return;
  }
  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function getId(storage, key) {
    try {
      let value = storage.getItem(key);
      if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
        value = makeId();
        storage.setItem(key, value);
      }
      return value;
    } catch (_) { return null; }
  }
  const visitorId = getId(window.localStorage, 'luxwear_analytics_visitor_v1');
  const sessionId = getId(window.sessionStorage, 'luxwear_analytics_session_v1');
  if (!visitorId || !sessionId) {
    console.warn('LUX WEAR analytics: browser storage unavailable; tracking skipped.');
    return;
  }
  const pagePath = (window.location.pathname || '/').slice(0, 512);
  let referrerHost = '';
  try { if (document.referrer) referrerHost = new URL(document.referrer).hostname.slice(0, 255); } catch (_) {}
  db.from('website_page_views').insert({
    visitor_id: visitorId, session_id: sessionId, page_path: pagePath,
    referrer_host: referrerHost || null
  }).then(({ error }) => {
    if (error) console.warn('LUX WEAR analytics: page view not recorded.', error.message);
  }).catch(error => console.warn('LUX WEAR analytics: page view request failed.', error));

  // Track only the visible label and type of clicked controls; never inspect form values.
  document.addEventListener('click', event => {
    const target = event.target && event.target.closest
      ? event.target.closest('a,button,[role="button"],input[type="submit"]') : null;
    if (!target || target.disabled || target.getAttribute('aria-hidden') === 'true') return;
    const label = String(target.dataset.analyticsLabel || target.getAttribute('aria-label') ||
      target.getAttribute('title') || target.innerText || target.textContent || target.id || '')
      .replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!label) return;
    let destinationHost = null;
    if (target.tagName === 'A' && target.href) {
      try {
        const destination = new URL(target.href, window.location.href);
        if (destination.hostname !== window.location.hostname) destinationHost = destination.hostname.slice(0, 255);
      } catch (_) {}
    }
    db.from('website_events').insert({
      visitor_id: visitorId, session_id: sessionId, page_path: pagePath,
      event_type: 'click',
      element_type: target.tagName.toLowerCase() === 'input' ? 'submit' : target.tagName.toLowerCase(),
      element_label: label,
      element_id: String(target.id || '').slice(0, 120) || null,
      destination_host: destinationHost
    }).then(({ error }) => {
      if (error) console.warn('LUX WEAR analytics: click not recorded.', error.message);
    }).catch(error => console.warn('LUX WEAR analytics: click request failed.', error));
  }, true);
})();