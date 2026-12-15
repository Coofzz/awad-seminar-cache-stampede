// npm run measure — re-runs every number in REPORT.md and slides.pdf.
//
// Each run is a fresh Node.js process (no warm JIT, no warm cache carried over), and the
// configurations are interleaved round by round so a slow moment on the machine hits all of them.
// Writes results/<run-id>/{raw.jsonl, env.json, summary.json, summary.md} and results/LATEST.
//
//   RUNS=7 npm run measure      (default 7; the study needs at least 5)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = Number(process.env.RUNS ?? 7);
if (!Number.isInteger(RUNS) || RUNS < 1) throw new Error('RUNS must be a positive integer');
if (RUNS < 5) console.warn(`warning: RUNS=${RUNS}; the study reports at least 5 runs`);

// Held fixed in every configuration unless the configuration says otherwise.
const FIXED = { n: 200, pool: 10, queryMs: 20, instances: 1 };

// The configurations. "main" answers the question; the others are the limits of the answer.
const CONFIGS = [
  { id: 'main/baseline', group: 'main', mode: 'baseline' },
  { id: 'main/singleflight', group: 'main', mode: 'singleflight' },
  { id: 'pool50/baseline', group: 'pool', mode: 'baseline', pool: 50 },
  { id: 'pool50/singleflight', group: 'pool', mode: 'singleflight', pool: 50 },
  { id: 'pool200/baseline', group: 'pool', mode: 'baseline', pool: 200 },
  { id: 'pool200/singleflight', group: 'pool', mode: 'singleflight', pool: 200 },
  { id: 'instances2/singleflight', group: 'instances', mode: 'singleflight', instances: 2 },
  { id: 'instances4/singleflight', group: 'instances', mode: 'singleflight', instances: 4 },
  { id: 'instances8/singleflight', group: 'instances', mode: 'singleflight', instances: 8 },
  { id: 'fail/baseline', group: 'fail', mode: 'baseline', failFirst: true },
  { id: 'fail/singleflight', group: 'fail', mode: 'singleflight', failFirst: true },
];

function runOnce(c) {
  const p = { ...FIXED, ...c };
  const args = [
    join(ROOT, 'src/run-once.js'),
    '--mode', p.mode,
    '--n', String(p.n),
    '--pool', String(p.pool),
    '--query-ms', String(p.queryMs),
    '--instances', String(p.instances),
  ];
  if (p.failFirst) args.push('--fail-first');
  return JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }).trim());
}

const runId = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replaceAll(':', '-');
const dir = join(ROOT, 'results', runId);
mkdirSync(dir, { recursive: true });
const startedAt = new Date().toISOString();

const raw = [];
for (let r = 1; r <= RUNS; r++) {
  for (const c of CONFIGS) {
    const row = { run: r, config: c.id, group: c.group, ...runOnce(c) };
    raw.push(row);
  }
  process.stdout.write(`round ${r}/${RUNS} done\n`);
}
writeFileSync(join(dir, 'raw.jsonl'), raw.map((x) => JSON.stringify(x)).join('\n') + '\n');

const METRICS = ['dbQueries', 'maxActiveConnections', 'p50Ms', 'p95Ms', 'maxMs', 'firstRequestMs', 'failedRequests'];
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 100) / 100;
};
const summary = CONFIGS.map((c) => {
  const rows = raw.filter((x) => x.config === c.id);
  const out = { config: c.id, group: c.group, runs: rows.length, params: { ...FIXED, ...c } };
  for (const k of METRICS) {
    const v = rows.map((x) => x[k]);
    out[k] = { median: median(v), min: Math.min(...v), max: Math.max(...v) };
  }
  return out;
});

const env = {
  runId,
  startedAt,
  finishedAt: new Date().toISOString(),
  runsPerConfig: RUNS,
  node: process.version,
  platform: `${os.type()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model ?? 'unknown',
  cores: os.cpus().length,
  memoryGiB: Math.round((os.totalmem() / 2 ** 30) * 10) / 10,
  fixed: FIXED,
};
writeFileSync(join(dir, 'env.json'), JSON.stringify(env, null, 2) + '\n');
writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');

const f = (m) => (m.min === m.max ? `${m.median}` : `${m.median} (${m.min}–${m.max})`);
const lines = [
  `# Results ${runId}`,
  '',
  `${RUNS} runs per configuration · Node ${env.node} · ${env.platform} · ${env.cpu}, ${env.cores} cores`,
  `Fixed unless stated: ${FIXED.n} concurrent requests, pool ${FIXED.pool}, ${FIXED.queryMs} ms per query, ${FIXED.instances} instance.`,
  'Cells: median (min–max) over the runs.',
  '',
  '| Configuration | DB queries | Max connections | p50 ms | p95 ms | max ms | First request ms | Failed requests |',
  '|---|---|---|---|---|---|---|---|',
  ...summary.map(
    (s) =>
      `| ${s.config} | ${f(s.dbQueries)} | ${f(s.maxActiveConnections)} | ${f(s.p50Ms)} | ${f(s.p95Ms)} | ${f(s.maxMs)} | ${f(s.firstRequestMs)} | ${f(s.failedRequests)} |`,
  ),
  '',
];
writeFileSync(join(dir, 'summary.md'), lines.join('\n'));
writeFileSync(join(ROOT, 'results', 'LATEST'), runId + '\n');
console.log('\n' + lines.join('\n'));
console.log(`raw output: results/${runId}/raw.jsonl`);
