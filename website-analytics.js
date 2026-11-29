/* LUX WEAR anonymous website analytics.
   Stores only a random browser visitor ID, tab session ID, path, and referrer host.
   No names, phone numbers, IP addresses, query strings, or full referrer URLs. */
(function () {
  'use strict';
  const db = window.luxwearSupabase;
  if (!db || typeof db.from !== 'function') {
    console.warn('LUX WEAR analytics: Supabase is not available; page view was not recorded.');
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
    } catch (_) {
      return null;
    }
  }
  let visitorId, sessionId;
  try {
    visitorId = getId(window.localStorage, 'luxwear_analytics_visitor_v1');
    sessionId = getId(window.sessionStorage, 'luxwear_analytics_session_v1');
  } catch (_) {}
  if (!visitorId || !sessionId) {
    console.warn('LUX WEAR analytics: browser storage is unavailable; skipped this view to avoid inaccurate visitor counts.');
    return;
  }
  const path = (window.location.pathname || '/').slice(0, 512);
  let referrerHost = '';
  try {
    if (document.referrer) referrerHost = new URL(document.referrer).hostname.slice(0, 255);
  } catch (_) {}
  db.from('website_page_views').insert({
    visitor_id: visitorId,
    session_id: sessionId,
    page_path: path,
    referrer_host: referrerHost || null
  }).then(({ error }) => {
    if (error) console.warn('LUX WEAR analytics: page view was not recorded.', error.message);
  }).catch(error => console.warn('LUX WEAR analytics: page view request failed.', error));
})();
