export function createProviderEventDeduper({ ttlMs = 10 * 60_000, maxEntries = 5000 } = {}) {
  const seen = new Map();
  return function isDuplicateProviderEvent(data, type, now = Date.now()) {
    const rawId = data?.msgId ?? data?.msg_id ?? data?.common?.msgId ?? data?.common?.msg_id ?? data?.eventId ?? "";
    const id = String(rawId).trim().slice(0, 160);
    if (!id) return false;
    for (const [key, at] of seen) {
      if (now - at > ttlMs) seen.delete(key);
    }
    const key = String(type || "event") + ":" + id;
    if (seen.has(key)) return true;
    seen.set(key, now);
    while (seen.size > maxEntries) seen.delete(seen.keys().next().value);
    return false;
  };
}
