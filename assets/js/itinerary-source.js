(() => {
  const normalizePayload = (payload) => {
    const itineraries = Array.isArray(payload?.itineraries) ? payload.itineraries : [];
    const disclaimer = typeof payload?.disclaimer === 'string' ? payload.disclaimer : '';
    return { itineraries, disclaimer };
  };

  const buildUrl = () => {
    const base = String(window.DREAMAITRIP_API_BASE || '').trim();
    if (!base) return 'assets/data/itineraries.json';
    return `${base.replace(/\/+$/, '')}/itineraries`;
  };

  const load = async (options = {}) => {
    const url = buildUrl();
    const resp = await fetch(url, { cache: 'no-store', signal: options.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const payload = await resp.json();
    return normalizePayload(payload);
  };

  window.DreamAiTripItinerarySource = { load };
})();
