// The baseline and the change. They share every line except the in-flight map.
export const TTL_MS = 60_000;

// BASELINE: plain cache-aside. On a miss, every caller queries the database itself.
export function cacheAside(cache, db) {
  return async function get(key) {
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const value = await db.query(key);
    cache.set(key, value, TTL_MS);
    return value;
  };
}

// CHANGE: cache-aside + single-flight. On a miss, the first caller queries the database;
// callers that miss the same key while that query is in flight wait for the same promise.
export function singleFlight(cache, db) {
  const inflight = new Map(); // key -> Promise of the value
  return async function get(key) {
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    let p = inflight.get(key);
    if (!p) {
      p = db
        .query(key)
        .then((value) => {
          cache.set(key, value, TTL_MS);
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };
}
