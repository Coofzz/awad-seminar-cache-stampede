Repository: https://github.com/Coofzz/awad-seminar-cache-stampede

# Cache stampede: does single-flight keep database load flat?

CSC13114 seminar · CQ2023/3 · topic C5 · team 23120017 (Trần Thanh An), 23120096 (Nguyễn Viết Toàn),
23120154 (Nguyễn Thanh Phong). All numbers below come from the run `results/2026-12-15T09-30-31Z/`.

## 1. The question

When a hot cache key expires while 200 requests arrive at once, **how many database queries per
expiry** does in-process single-flight coalescing save compared with plain cache-aside, and **how does
it change p95 request latency (ms)**?

A *cache stampede* is what happens at that moment: every request misses the cache at the same time,
and with plain cache-aside every one of them queries the database for the same value.
*Single-flight* is the fix we test: the first request that misses queries the database; requests
that miss the same key while that query is in flight wait for it and receive the same result. The
name and the semantics come from Go's `golang.org/x/sync/singleflight` [5].

## 2. The baseline and the change

Both are in `src/strategies.js`. They share every line except the in-flight map:

- **Baseline, `cacheAside`:** on a miss, the caller queries the database and fills the cache.
- **Change, `singleFlight`:** on a miss, the caller looks for an in-flight query for the key. If there
  is one, it awaits that promise; if not, it starts the query, stores the promise, and removes it when
  the query settles. A cache hit takes the same path in both, so the change costs nothing on hits.

## 3. Setup: what was held fixed

| Held fixed | Value |
|---|---|
| Machine | cloud Linux VM, Intel Xeon @ 2.30 GHz, 2 cores (`env.json`) |
| Runtime | Node.js v22.23.5 (`env.json`); the v22 line "Jod" is LTS [1, 2]. No dependencies |
| Load | 200 requests for the same key, all started in the same tick (`src/scenario.js`) |
| Cache state | the key is present but expired in every app instance at the start (`setExpired`) |
| Database | simulated: a pool of 10 connections, each query holds one for 20 ms (`src/db.js`) |
| Instances | 1 app instance |
| Runs | 7 per configuration, each in a fresh Node.js process; configurations interleaved |

Latency is measured per request with `performance.now()`, a high-resolution millisecond clock [4],
from the call to `get('hot')` until it resolves. p95 is taken over the 200 requests of one run; the
tables give the **median over 7 runs, with the min–max range** in brackets.

The configurations named *pool* and *instances* change one parameter each, to show where the answer
stops holding (section 6). The configuration *fail* makes the first database query fail once.

## 4. The numbers

**Main result** (pool 10, 1 instance):

| | Cache-aside (baseline) | Single-flight (change) |
|---|---|---|
| Database queries per expiry | 200 | 1 |
| Most connections in use at once | 10 | 1 |
| p50 latency (ms) | 204.29 (202.07–205.91) | 20.74 (19.77–20.98) |
| **p95 latency (ms)** | **386.82 (383.67–388.51)** | **20.79 (19.81–21.05)** |
| Max latency (ms) | 407.09 (404.01–408.91) | 20.92 (19.98–21.31) |
| First request's latency (ms) | 20.44 (20.05–21.12) | 20.92 (19.98–21.31) |

The database query count did not vary across runs (200 and 1 in all 7). With the baseline, the 200
queries queue behind 10 connections and run in 20 waves of 20 ms, which is where the p95 of
386.82 ms comes from. With single-flight there is one query, and every request waits only for it.

**What the change costs, measured:**

| Configuration | Cache-aside | Single-flight |
|---|---|---|
| p95 (ms), pool of 50 connections | 82.52 (81.47–84.15) | 20.89 (19.99–21.04) |
| p95 (ms), pool of 200 connections | 20.51 (20.2–21.39) | 19.94 (19.71–20.96) |
| DB queries per expiry, 2 / 4 / 8 app instances | — | 2 / 4 / 8 |
| Failed requests when the first query fails once | 1 | 200 |

## 5. Findings and recommendation

1. **Database load: 200 queries become 1.** This holds in every configuration with one app instance,
   whatever the pool size. It is the dependable benefit.
2. **Latency: the gain depends on how scarce database connections are.** With a pool of 10, p95 falls
   from 386.82 ms to 20.79 ms; with 50, from 82.52 ms to 20.89 ms; with 200 connections there is no
   difference (20.51 ms against 19.94 ms, overlapping ranges). Single-flight removes queueing; when
   nothing queues, there is nothing to remove.
3. **The first request pays nothing measurable.** Its latency is 20.44 ms with the baseline and
   20.92 ms with single-flight, and the two ranges overlap. An in-process map lookup adds no round
   trip, unlike a distributed lock in a shared store, which needs at least one extra network round
   trip (not measured here).
4. **It only coalesces inside one process.** With 8 app instances sharing one database, single-flight
   still sends 8 queries per expiry: one per instance. That is far fewer than 200, but the load now
   grows with the number of instances.
5. **It amplifies a failure.** When the one shared query fails, every waiting request receives the
   same error: 200 failed requests instead of 1. This follows from the semantics: duplicates "receive
   the same results" [5], errors included.

**Recommendation.** Add single-flight in front of any cache-aside read for keys that are hot and
expensive to recompute: it is a few lines, needs no infrastructure, and cuts a stampede to one query
per instance. **Do not rely on it alone when:** (a) you run many instances and the database cannot
take one query per instance at once — add a shared lock or early refresh; (b) the backing call fails
transiently and a failure must not reach every waiter — do not cache the rejected promise, or retry
the leader before sharing; (c) the value must be fresh per user — single-flight shares one result for
one key.

## 6. Limits of this measurement

- **The database is simulated.** A query is a fixed 20 ms hold on one of a fixed number of
  connections. A real database's latency grows with load in other ways (CPU, locks, disk), so the
  absolute milliseconds will differ; the query counts will not.
- **Timer precision.** Node.js "makes no guarantees about the exact timing" of `setTimeout` [3]; a
  query may take slightly more than 20 ms. This is part of the reported spread.
- **One key, one burst.** We measure a single expiry of one key with 200 simultaneous requests, not a
  steady workload with many keys and staggered arrivals.
- **One machine.** Every run used the machine in section 3. On another machine the milliseconds may
  shift slightly; the counts are fixed by the logic and do not depend on the machine.
- **What would change the result:** more database connections (the latency gain shrinks, as measured);
  more app instances (more queries, as measured); a slower or failing backend (longer waits, shared
  failures, as measured).

## Sources (all read on 2026-12-15)

1. Node.js, *Node.js Releases* — v22, codename Jod, first released Apr 24, 2024, status LTS.
   https://nodejs.org/en/about/previous-releases
2. Node.js, *Node.js 22.11.0 (LTS)* release notes — the 22.x line moved to LTS 'Jod' on 2024-10-29,
   then to Maintenance until end of life in April 2027. https://nodejs.org/en/blog/release/v22.11.0
3. Node.js v22 documentation, *Timers* — "The callback will likely not be invoked in precisely delay
   milliseconds." https://nodejs.org/download/release/v22.23.3/docs/api/timers.html
4. Node.js v22 documentation, *Performance measurement APIs* — `performance.now()` "Returns the current
   high resolution millisecond timestamp". https://nodejs.org/download/release/v22.23.3/docs/api/perf_hooks.html
5. Go, `golang.org/x/sync/singleflight` source, tag v0.20.0 — "a duplicate function call suppression
   mechanism"; "the duplicate caller waits for the original to complete and receives the same results."
   https://go.googlesource.com/sync/+/refs/tags/v0.20.0/singleflight/singleflight.go ·
   https://pkg.go.dev/golang.org/x/sync/singleflight
6. CSC13114 seminar brief, topic C5 *Multi-layer caching and cache stampede* (Classroom).
