interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

// In-memory cache (survives page interactions, cleared on reload)
const memCache = new Map<string, CacheEntry<unknown>>();

export function cacheGet<T>(key: string): T | null {
  const mem = memCache.get(key);
  if (mem && Date.now() < mem.expiresAt) return mem.value as T;

  // Try localStorage fallback
  try {
    const raw = localStorage.getItem(`omni:${key}`);
    if (raw) {
      const entry = JSON.parse(raw) as CacheEntry<T>;
      if (Date.now() < entry.expiresAt) {
        memCache.set(key, entry as CacheEntry<unknown>);
        return entry.value;
      }
      localStorage.removeItem(`omni:${key}`);
    }
  } catch {
    // localStorage unavailable or JSON malformed — ignore
  }
  return null;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
  memCache.set(key, entry as CacheEntry<unknown>);

  try {
    localStorage.setItem(`omni:${key}`, JSON.stringify(entry));
  } catch {
    // Storage full or unavailable — memory-only is fine
  }
}

export function cacheClear(key: string): void {
  memCache.delete(key);
  try { localStorage.removeItem(`omni:${key}`); } catch { /* ignore */ }
}
