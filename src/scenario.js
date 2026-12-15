import { SimulatedDb } from './db.js';
import { TtlCache } from './cache.js';
import { cacheAside, singleFlight } from './strategies.js';

export function percentile(values, p) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)];
}

const round = (x) => Math.round(x * 100) / 100;

// One stampede: the hot key has just expired in every app instance, and `n` requests arrive at
// once, spread round-robin over `instances` app instances that share one database.
export async function runStampede({ mode, n, poolSize, queryMs, instances = 1, failFirst = false }) {
  const db = new SimulatedDb({ poolSize, queryMs, failFirst });
  const make = mode === 'singleflight' ? singleFlight : cacheAside;
  const apps = Array.from({ length: instances }, () => {
    const cache = new TtlCache();
    cache.setExpired('hot', 'stale-value');
    return make(cache, db);
  });

  // All requests start in the same tick: they are truly concurrent.
  const results = await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const t0 = performance.now();
      try {
        await apps[i % instances]('hot');
        return { ms: performance.now() - t0, ok: true };
      } catch {
        return { ms: performance.now() - t0, ok: false };
      }
    }),
  );

  const ms = results.map((r) => r.ms);
  return {
    dbQueries: db.queries,
    maxActiveConnections: db.maxActive,
    maxQueuedQueries: db.maxWaiting,
    p50Ms: round(percentile(ms, 50)),
    p95Ms: round(percentile(ms, 95)),
    maxMs: round(Math.max(...ms)),
    firstRequestMs: round(ms[0]),
    failedRequests: results.filter((r) => !r.ok).length,
  };
}
