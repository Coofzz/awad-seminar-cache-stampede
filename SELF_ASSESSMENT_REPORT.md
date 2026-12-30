# Self-assessment — Seminar

Team 23120017 · 23120096 · 23120154 · repository https://github.com/Coofzz/awad-seminar-cache-stampede

| # | Criterion | Max | Our mark | Evidence |
|---|---|---|---|---|
| 1 | Question and baseline | 15 | 14 | One measurable question with units (DB queries per expiry; p95 ms): REPORT §1, README top. Baseline and change differ in one thing, the in-flight map: `src/strategies.js`, REPORT §2, slide 4. Held fixed: REPORT §3 table, `results/2026-12-15T09-30-31Z/env.json`. |
| 2 | Measurement re-runs | 30 | 29 | One command `npm run measure`, no install, Node ≥ 20: README. 7 runs per configuration, fresh process each, interleaved: `scripts/measure.js`. Raw output of every run: `results/2026-12-15T09-30-31Z/raw.jsonl` (77 runs); median and min–max: `summary.md`. Medians re-computed from raw runs, no mismatch: AI-LOG "Kept". Recording: 3:04 – 3:18 (command running live, log on screen). |
| 3 | Findings and recommendation | 20 | 19 | Numbers with units and spread: REPORT §4. Five findings incl. where it stops helping (pool 200, 8 instances, failure): REPORT §5. Recommendation incl. when NOT to use: REPORT §5, slide 11. Limits and what would change the result: REPORT §6. |
| 4 | Talk | 15 | 13 | Recording 7:56: https://youtu.be/fWzUwT5EIa0 (TALK.md). All three present, in order An, Toàn, Phong. Opens with the question: 0:16. Measure command running and its log: 3:04 – 3:18. Headline 200 → 1 queries, p95 386.82 → 20.79 ms with ranges: 3:43. Recommendation: 6:34. Not 15: the talk ends on slide 12 (how we checked) right after the recommendation, and it was joined from three recordings and played at 1.08× (said in TALK.md). |
| 5 | Sources and facts | 10 | 10 | Official docs only (nodejs.org, Go source), each with date read 2026-12-15: REPORT "Sources". Versions from `env.json`. Claims limited to what sources and our logs support (e.g. distributed lock cost marked "not measured"): REPORT §5. |
| 6 | AI-LOG | 10 | 10 | Real Changed/Rejected: AI-LOG.md. Assistant errors and how we caught them: naive harness with equal p95 (`results/discarded-draft/output.txt`), slide 6 log not matching real output, slide 4 code not matching `src/strategies.js`. |
| | **Total** | **100** | **95** | |

## What we did not manage

- **No real database.** The database is a simulated pool with a fixed 20 ms per query. Query counts
  transfer to a real system; the absolute milliseconds do not (REPORT §6).
- **One key, one burst.** We did not measure a steady workload with many keys. The reported numbers
  come from one Linux VM. We re-ran on a Mac (TALK.md; raw output not committed) and on two Windows
  machines (`results/2026-12-30T07-06-39Z/`, `results/2026-12-30T10-03-24Z/`): 200 → 1 queries held,
  but baseline p95 differed (about 397 ms, 593.8 ms, and 562.57 ms against 386.82 ms).
- **The distributed alternative was not measured.** A shared lock (e.g. in Redis) is discussed only as
  a recommendation, not measured.
- **Recording was not one take.** We recorded the three parts separately and joined them; to fit 8 minutes
  we trimmed pauses and play the video at 1.08× (TALK.md).

> If the final total changes (e.g. after scoring criterion 4 on the recording), change the total here
> and the number in the zip file name together: `23120017-23120096-23120154_<total>.zip` — here `_95.zip`.
