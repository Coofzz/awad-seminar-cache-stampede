// One run in its own process: node src/run-once.js --mode baseline|singleflight
//   [--n 200] [--pool 10] [--query-ms 20] [--instances 1] [--fail-first]
// Prints one line of JSON: the parameters and the measured numbers.
import { runStampede } from './scenario.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? def : args[i + 1];
};
const params = {
  mode: opt('mode', 'baseline'),
  n: Number(opt('n', 200)),
  poolSize: Number(opt('pool', 10)),
  queryMs: Number(opt('query-ms', 20)),
  instances: Number(opt('instances', 1)),
  failFirst: args.includes('--fail-first'),
};
if (!['baseline', 'singleflight'].includes(params.mode)) {
  console.error('--mode must be baseline or singleflight');
  process.exit(2);
}
const metrics = await runStampede(params);
console.log(JSON.stringify({ ...params, ...metrics }));
