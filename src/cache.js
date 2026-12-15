// An in-process cache with a time-to-live per entry.
export class TtlCache {
  constructor() {
    this.entries = new Map(); // key -> { value, expiresAt }
  }

  get(key) {
    const e = this.entries.get(key);
    if (!e || e.expiresAt <= performance.now()) return undefined; // missing or expired
    return e.value;
  }

  set(key, value, ttlMs) {
    this.entries.set(key, { value, expiresAt: performance.now() + ttlMs });
  }

  // Puts an entry that has already expired: the state right after a hot key's TTL runs out.
  setExpired(key, value) {
    this.entries.set(key, { value, expiresAt: performance.now() - 1 });
  }
}
