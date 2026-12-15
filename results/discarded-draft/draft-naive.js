// First draft of the harness, kept to document a measurement mistake (see AI-LOG.md).
// The "database" is a bare setTimeout: it has unlimited capacity.
const QUERY_MS = 20, N = 200;
let queries = 0;
const db = () => new Promise(r => { queries++; setTimeout(() => r('v'), QUERY_MS); });
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.ceil(p / 100 * s.length) - 1]; };
async function run(mode) {
  queries = 0; const cache = new Map(); const inflight = new Map();
  const get = async (k) => {
    if (cache.has(k)) return cache.get(k);
    if (mode === 'singleflight') {
      if (!inflight.has(k)) inflight.set(k, db().finally(() => inflight.delete(k)));
      const v = await inflight.get(k); cache.set(k, v); return v;
    }
    const v = await db(); cache.set(k, v); return v;
  };
  const lat = await Promise.all(Array.from({ length: N }, async () => { const t = performance.now(); await get('hot'); return performance.now() - t; }));
  return { mode, queries, p95: +pct(lat, 95).toFixed(1) };
}
console.log(JSON.stringify(await run('baseline')));
console.log(JSON.stringify(await run('singleflight')));
