# Cache stampede: does single-flight keep database load flat?

CSC13114 seminar study · CQ2023/3 · topic C5 (multi-layer caching and cache stampede), shared with
other teams under the Extra-row rule. Team: 23120017 · 23120096 · 23120154.

**Question.** When a hot cache key expires while 200 requests arrive at once, how many database
queries per expiry does in-process single-flight coalescing save compared with plain cache-aside,
and how does it change p95 request latency (ms)?

- The study: [`REPORT.md`](REPORT.md) · the talk: [`TALK.md`](TALK.md) · the slides: [`slides.pdf`](slides.pdf)
- Raw output of every reported run: [`results/`](results/) (the run the report quotes is named in
  [`results/LATEST`](results/LATEST))

## From a fresh clone to the numbers

You need **Node.js 20 or later** and nothing else: no `npm install`, no database, no Docker, no API
key. The study uses only Node's built-in modules.

```bash
git clone https://github.com/Coofzz/awad-seminar-cache-stampede.git
cd awad-seminar-cache-stampede
node -v                 # v20 or later; we measured on v22.23.5
npm run measure         # about 10–20 seconds
```

`npm run measure` runs 11 configurations 7 times each. Every run is a fresh Node.js process, and the
configurations are interleaved round by round. It prints a table and writes:

| File | What |
|---|---|
| `results/<run-id>/raw.jsonl` | one JSON line per run: parameters and every measured number |
| `results/<run-id>/summary.json`, `summary.md` | median, min and max per configuration |
| `results/<run-id>/env.json` | Node version, OS, CPU, cores, memory, start and end time |
| `results/LATEST` | the id of the newest run |

More runs: `RUNS=10 npm run measure`. One run by hand:
`node src/run-once.js --mode singleflight --pool 10 --instances 1` (add `--fail-first` for the
failure case).

The charts in `slides.pdf` are drawn from `results/<LATEST>/summary.json` by
`python3 slides/make_charts.py` (needs matplotlib; only for the slides, not for the measurement).

## What is in the code

| File | Role |
|---|---|
| `src/strategies.js` | **the baseline and the change**: `cacheAside` and `singleFlight`, identical except for the in-flight map |
| `src/db.js` | a simulated database with a fixed-size connection pool (each query holds one connection for 20 ms) |
| `src/cache.js` | an in-process TTL cache; `setExpired` puts the state right after a key's TTL runs out |
| `src/scenario.js` | one stampede: the key has just expired, 200 requests start in the same tick |
| `src/run-once.js` | one run, in its own process, printing one JSON line |
| `scripts/measure.js` | the measure command |
| `results/discarded-draft/` | our first harness and its output, kept because it measured the wrong thing (see `AI-LOG.md`) |
