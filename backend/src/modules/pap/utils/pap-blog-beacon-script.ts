/** Embeddable beacon for peachstatecpa.com blog pages — served at GET /api/v1/pap/beacon.js */
export function buildPapBlogBeaconScript(): string {
  return `(function () {
  var SESSION_KEY = 'pap_blog_session';

  function sessionId() {
    try {
      var existing = sessionStorage.getItem(SESSION_KEY);
      if (existing) return existing;
      var id = 'sess-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(SESSION_KEY, id);
      return id;
    } catch (_e) {
      return 'sess-anon-' + Date.now().toString(36);
    }
  }

  function readConfig() {
    var script = document.currentScript;
    if (!script) return null;

    var apiBase = script.getAttribute('data-api-base') || '';
    apiBase = apiBase.replace(/\\/$/, '');

    return {
      endpoint: apiBase ? apiBase + '/pap/analytics/events' : null,
      trackingReference: script.getAttribute('data-tracking-reference') || script.getAttribute('data-tracking-code') || undefined,
      platformPackId: script.getAttribute('data-platform-pack-id') || undefined,
      contentAssetId: script.getAttribute('data-content-asset-id') || undefined,
      destinationUrl: script.getAttribute('data-destination-url') || undefined,
      ctaSelector: script.getAttribute('data-cta-selector') || '[data-pap-blog-cta]'
    };
  }

  function send(eventType, extra) {
    var cfg = readConfig();
    if (!cfg || !cfg.endpoint) return;
    if (!cfg.trackingReference && !cfg.platformPackId && !cfg.contentAssetId) return;

    var body = {
      eventType: eventType,
      trackingReference: cfg.trackingReference,
      platformPackId: cfg.platformPackId,
      contentAssetId: cfg.contentAssetId,
      sessionIdentifier: sessionId(),
      metricValue: 1,
      pageUrl: window.location.href,
      referrer: document.referrer || undefined
    };

    if (extra && typeof extra === 'object') {
      for (var key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) body[key] = extra[key];
      }
    }

    var payload = JSON.stringify(body);

    if (navigator.sendBeacon) {
      try {
        navigator.sendBeacon(cfg.endpoint, new Blob([payload], { type: 'application/json' }));
        return;
      } catch (_beaconErr) { /* fall through */ }
    }

    fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'omit'
    }).catch(function () { /* silent — analytics must not break the page */ });
  }

  function bindCtaClicks(cfg) {
    if (!cfg || !cfg.destinationUrl) return;
    var nodes = document.querySelectorAll(cfg.ctaSelector);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].addEventListener('click', function () {
        send('CLICK');
      });
    }
  }

  var config = readConfig();
  send('IMPRESSION');
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindCtaClicks(config); });
  } else {
    bindCtaClicks(config);
  }

  window.PapBlogBeacon = { track: send, impression: function () { send('IMPRESSION'); }, click: function () { send('CLICK'); } };
})();
`;
}
