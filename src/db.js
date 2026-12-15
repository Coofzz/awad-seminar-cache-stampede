// A simulated database with a fixed-size connection pool.
//
// Each query holds one connection for `queryMs` milliseconds. When every connection is busy,
// a new query waits in a FIFO queue. This is what makes a stampede expensive: 200 queries on a
// pool of 10 run in 20 waves. Nothing else about a real database is modelled (see REPORT.md, Limits).
export class SimulatedDb {
  constructor({ poolSize, queryMs, failFirst = false }) {
    this.poolSize = poolSize;
    this.queryMs = queryMs;
    this.failFirst = failFirst; // the first query fails with a transient error (experiment E4)
    this.queries = 0; // queries received
    this.active = 0; // queries holding a connection now
    this.maxActive = 0;
    this.waiting = []; // queries waiting for a free connection
    this.maxWaiting = 0;
  }

  query(key) {
    const index = this.queries++;
    return new Promise((resolve, reject) => {
      const start = () => {
        this.active++;
        this.maxActive = Math.max(this.maxActive, this.active);
        setTimeout(() => {
          this.active--;
          const next = this.waiting.shift();
          if (next) next();
          if (this.failFirst && index === 0) reject(new Error('transient database error'));
          else resolve(`value-of-${key}`);
        }, this.queryMs);
      };
      if (this.active < this.poolSize) start();
      else {
        this.waiting.push(start);
        this.maxWaiting = Math.max(this.maxWaiting, this.waiting.length);
      }
    });
  }
}
