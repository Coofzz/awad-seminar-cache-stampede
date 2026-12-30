# AI log

**Tool:** Claude (Anthropic), Claude Opus 5.5 model, in the claude.ai app, December 2026.
**Used for:** choosing the topic within the brief, writing the harness and the measure script, drawing
the charts, and drafting REPORT.md, the slides and the talk script. The team read, ran and checked the
results; the decisions below say who caught what.

## Changed or rejected — where the assistant was wrong

### 1. Rejected: the first benchmark measured the wrong thing (assistant's error)

- **What the assistant produced:** a first harness in which the "database" was a bare
  `setTimeout(20)` per query — in effect a database with unlimited connections.
- **How we caught it:** we ran it 3 times. Cache-aside sent 200 queries and single-flight sent 1, but
  p95 was the same for both: 20.6–21.5 ms against 19.9–20.5 ms (`results/discarded-draft/output.txt`).
  With unlimited connections nothing ever waits, so the harness could not show the latency effect at
  all, and a "no latency difference" conclusion would have been an artefact of the harness.
- **What we did:** rejected it, kept the draft and its output in `results/discarded-draft/` as
  evidence, and added a fixed connection pool with a FIFO queue (`src/db.js`). We then added the pool
  50 and pool 200 configurations, which show that this difference really does depend on the pool.

### 2. Changed: the "log" on slide 6 was not the real output (assistant's error)

- **What the assistant produced:** slide 6 showed a four-column table under `$ npm run measure`,
  presented as the command's output. The real command prints eight columns and an environment header.
- **How we caught it:** comparing the slide line by line with `scripts/measure.js` (the `lines`
  array) and `results/2026-12-15T09-30-31Z/summary.md`.
- **What we did:** replaced it with the real lines, cutting columns and rows only with a visible `…`,
  and said on the slide that it is an excerpt.

### 3. Changed: code on slide 4 did not match the repository (assistant's error)

- The slide's code used a constant `TTL`; `src/strategies.js` uses `TTL_MS`. Caught by comparing the
  slide with the file; fixed so that the slide is a copy of the real code, not a paraphrase.

### 4. Changed: a rounded number in the report

- A draft of REPORT.md section 4 said the baseline's p95 was "about 387 ms". We replaced it with the
  logged median, 386.82 ms, so that every number in the report can be found in `summary.md`.

### 5. Changed: facts checked against official documentation, not taken from the assistant

- Node.js 22's status (LTS "Jod", end of life April 2027), what `setTimeout` guarantees and what
  `performance.now()` returns were checked on nodejs.org; the semantics of single-flight on the Go
  package's source. Dates read are in REPORT.md, "Sources". We kept only claims these pages support;
  for example, the report says only that a distributed lock needs at least one extra network round trip
  and marks it "not measured", instead of giving a number for it.

## Kept as the assistant wrote it (after checking)

- `src/strategies.js`: checked that the two functions differ only in the in-flight map.
- `scripts/measure.js`: checked that every run is a fresh process, that configurations are interleaved,
  and that the median and range in `summary.json` match `raw.jsonl`: re-computed from the 77 raw runs
  for all 11 configurations (DB queries, p50, p95, first request, failed requests), no mismatch. For
  example, `main/baseline` p95 over its 7 runs, sorted: 383.67, 384.68, 386.16, **386.82**, 387.4,
  387.94, 388.51 → median 386.82, range 383.67–388.51.

## Team review

Each member recorded the part they present from the TALK.md script. Toàn re-ran `npm run measure` on
his Mac during the recording (200 → 1 queries; baseline p95 about 397 ms against 386.82 ms in the
committed Linux run).

- An: reviewed slides 1–4 and recorded my part (question, stampede, baseline vs change). Also re-ran
  `npm run measure` on Windows 11 (`results/2026-12-30T07-06-39Z/`): 200 → 1 queries as in REPORT.md;
  baseline p95 593.8 ms there against 386.82 ms in the committed Linux run.
- Phong: reviewed slides 9–12 and recorded my part (multi-instance cost, failure amplification,
  recommendation, discarded naive draft). Also re-ran `npm run measure` on Windows 11
  (`results/2026-12-30T10-03-24Z/`): 200 → 1 queries, 2 / 4 / 8 queries across 2 / 4 / 8 instances,
  and 1 → 200 failed requests on `failFirst`, matching REPORT.md; baseline p95 562.57 ms there
  against 386.82 ms in the committed Linux run (25.94 ms with single-flight).

### 2026-12-30 — joining the recording
- **What the assistant did:** joined the three recordings, evened out their loudness (An's part was much
  quieter), trimmed pauses longer than about 1 s and sped the whole video up 1.08× so that it fits in
  8 minutes (8:57 raw, 8:34 after trimming, 7:56 published).
- **Kept as is:** the pauses while `npm run measure` runs, so the measurement is seen running.
- **Changed because of the assistant's check:** the talk ends on slide 12, after the recommendation on
  slide 11; we score criterion 4 at 13, not 15, and say why in the self-assessment.
