/** Sends shop events only when they are complete, allowed and new. It works with any destination: dataLayer, GA4 or your own server. */

/** Fields that each event needs. Without them a report is wrong and nobody notices. */
export const SHOP_EVENTS = {
  view_item: ['currency', 'value', 'items'],
  add_to_cart: ['currency', 'value', 'items'],
  begin_checkout: ['currency', 'value', 'items'],
  purchase: ['transaction_id', 'currency', 'value', 'items'],
  experiment_seen: ['experiment', 'version'],
};

/** These may be counted only once. The key says what makes them the same event. */
const ONCE = {
  purchase: (data) => data.transaction_id,
  experiment_seen: (data) => data.experiment,
};

const PERSONAL_KEY = /^(e-?mail|phone|(first|last|full)_?name|address|street|zip|postal_?code)$/i;
const EMAIL = /[^\s@/?=&]+@[^\s@/?=&]+\.[a-z]{2,}/i;

/** Path of the first personal value, or null. An address in a URL is the usual leak. */
export function personalData(value, path = '') {
  if (typeof value === 'string') return EMAIL.test(decodeURIComponentSafe(value)) ? path : null;
  if (value === null || typeof value !== 'object') return null;
  for (const [key, inner] of Object.entries(value)) {
    const here = path ? `${path}.${key}` : key;
    if (PERSONAL_KEY.test(key)) return here;
    const found = personalData(inner, here);
    if (found) return found;
  }
  return null;
}

function decodeURIComponentSafe(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * @param {object} options
 * @param {(name: string, data: object) => void} options.send
 * @param {(name: string, reason: string) => void} [options.onReject] Use it in your tests and previews.
 * @param {{ has(key: string): boolean, add(key: string): unknown }} [options.seen] Default is memory. Pass a stored set to survive a reload, but only create it after a yes.
 */
export function createTracker({ send, onReject = () => {}, events = SHOP_EVENTS, seen = new Set() }) {
  let consent = 'unknown';
  let waiting = [];

  const deliver = ({ name, data }) => {
    const id = ONCE[name]?.(data);
    const key = `${name}:${id}`;
    if (id !== undefined && seen.has(key)) return onReject(name, 'already sent');
    send(name, data);
    if (id !== undefined) seen.add(key);
  };

  return {
    track(name, data = {}) {
      if (!Object.hasOwn(events, name)) return onReject(name, 'unknown event');
      const missing = events[name].filter((field) => data[field] === undefined || data[field] === '');
      if (missing.length) return onReject(name, `missing: ${missing.join(', ')}`);
      if ('value' in data && !Number.isFinite(data.value)) return onReject(name, 'value is not a number');
      const personal = personalData(data);
      if (personal) return onReject(name, `personal data in ${personal}`);
      if (consent === 'no') return onReject(name, 'no consent');
      const event = { name, data: structuredClone(data) };
      if (consent === 'unknown') waiting.push(event); // only in memory, gone with the page
      else deliver(event);
    },
    /** Call it with the answer of the visitor, also when the answer changes later. */
    setConsent(allowed) {
      consent = allowed ? 'yes' : 'no';
      const events = waiting;
      waiting = [];
      if (allowed) events.forEach(deliver);
    },
  };
}
