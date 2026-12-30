# Talk

**Recording (7:56, unlisted YouTube):** https://youtu.be/fWzUwT5EIa0

Edited: the three parts were recorded separately (An, Toàn, Phong) and joined in that order; pauses
longer than about 1 s were trimmed (not while `npm run measure` runs) and the whole video plays at
1.08× so that it fits in 8 minutes. Toàn ran `npm run measure` live on his Mac (Node v26.13.0,
Apple M1 Pro): 200 → 1 queries as in REPORT.md; baseline p95 about 397 ms there against 386.82 ms in
the committed Linux run, which REPORT.md §6 expects ("on another machine the milliseconds may shift").

Slides: [`slides.pdf`](slides.pdf) (12 slides). Every member presents one part. The recording shows the
measure command running and its log (Speaker 2, slide 6).

## Who presents what

| Part | Slides | Speaker | Target time |
|---|---|---|---|
| Question, stampede, baseline vs change | 1–4 | Trần Thanh An (23120017) | 0:00–2:10 |
| Setup, live measurement, headline, pool size | 5–8 | Nguyễn Viết Toàn (23120096) | 2:10–5:10 |
| Costs, failure case, recommendation, how we checked | 9–12 | Nguyễn Thanh Phong (23120154) | 5:10–7:40 |

## Script

### Speaker 1 — An (slides 1–4, about 2 min)

**Slide 1 (0:00).** "We are team 23120017, 23120096 and 23120154. Our study is about cache stampede."

**Slide 2 (0:10) — open with the question.** "Our question: when a hot cache key expires while 200
requests arrive at once, how many database queries per expiry does in-process single-flight save
compared with plain cache-aside, and how does it change p95 latency in milliseconds?"

**Slide 3 (0:40).** "A stampede: the key expires, all 200 requests miss at the same time, and with
cache-aside each one queries the database for the same value. Our database has 10 connections, so the
queries wait in line. Single-flight lets the first miss query the database and the others wait for
that query and share its result. The idea comes from Go's singleflight package."

**Slide 4 (1:20).** "Here is the baseline and the change, side by side. They are the same code except
for this in-flight map: if a query for the key is already running, we return its promise instead of
starting another. The cache hit path is the same in both. Toàn will show how we measured it."

### Speaker 2 — Toàn (slides 5–8, about 3 min)

**Slide 5 (2:10).** "What we held fixed: 200 requests for one key, the key expired at the start, a
simulated database with 10 connections and 20 ms per query, Node 22, one machine. Each configuration
runs 7 times, each in a fresh Node process, and we report the median with the min–max range."

**Slide 6 (2:40) — show the measurement.** Switch to the terminal. Run `npm run measure` from a fresh
clone (about 10–20 s) and keep the printed table on screen. "This is one command. It writes the raw
output of every run to `results/`. These two rows are the main result."

**Slide 7 (3:40) — headline number with unit and spread.** "Database queries per expiry: 200 with
cache-aside, 1 with single-flight, in all 7 runs. p95 latency: 386.82 milliseconds, range 383.67 to
388.51, down to 20.79 milliseconds, range 19.81 to 21.05."

**Slide 8 (4:20).** "But the latency gain depends on the pool size. With 50 connections, 82.5 against
20.9 ms. With 200 connections there is no difference: 20.5 against 19.9, overlapping ranges. Single-
flight removes queueing; if nothing queues, there is nothing to gain. The query savings, 200 to 1,
stay at every pool size. Phong will cover what it costs."

### Speaker 3 — Phong (slides 9–12, about 2.5 min)

**Slide 9 (5:10).** "Cost one: it works inside one process. With 8 app instances we still send 8
queries per expiry, one per instance. The first request pays nothing measurable: 20.44 ms with the
baseline, 20.92 with single-flight, and the ranges overlap."

**Slide 10 (5:50).** "Cost two: when the one shared query fails, every waiter gets the error. In our
run, 1 failed request with cache-aside, 200 with single-flight."

**Slide 11 (6:30) — end with the recommendation.** "Our recommendation: use single-flight in front of
cache-aside for hot, expensive keys. Do not rely on it alone when many instances share a database that
cannot take one query per instance, and do not share a failed result: retry the leader first. Limits:
our database is simulated, one key, one burst, one machine."

**Slide 12 (7:10).** "Last, how we checked ourselves: our first harness had a database with unlimited
connections, and it showed the same p95 for both versions, so it could not answer the question. We
kept that draft in the repo and added a connection pool. Thank you."

## Time stamps in the recording

Times in the published recording; the self-assessment points to them.

| What | Time |
|---|---|
| Question stated (slide 2, An) | 0:16 |
| Measure command running and its log on screen (Toàn) | 3:04 – 3:18 |
| Headline number with unit and spread (slide 7) | 3:43 |
| Recommendation (slide 11, Phong) | 6:34 |
| Total length | 7:56 |
