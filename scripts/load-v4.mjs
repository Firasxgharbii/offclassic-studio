import pg from "pg";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
if (
  process.env.PGHOST !== process.cwd() + "/.local/v4/s" ||
  !/^bench[0-9]+$/.test(process.env.PGDATABASE)
)
  throw Error("Isolated cluster only");
const pool = new pg.Pool({
  host: process.env.PGHOST,
  database: process.env.PGDATABASE,
  max: 6,
});
const q = (s, p) => pool.query(s, p);
const results = [];
try {
  await q(`INSERT INTO "Account"(id,email,hash,company) SELECT 'a'||i,i||'@example.invalid','!', 'QA '||i FROM generate_series(0,999)i;
INSERT INTO "Card"(id,owner,label,points) SELECT 'c'||i,'a'||(i%1000),'QA '||i,10 FROM generate_series(0,99999)i;
INSERT INTO "Pass"(card,secret,birthday,consent) SELECT id,md5(id),'',false FROM "Card";`);
  for (let i = 0; i < 10; i++)
    await q(
      `INSERT INTO "Entry"(id,card,delta,reason,created) SELECT $1||'-'||i,'c'||i,1,'QA',now()-i%90*interval '1 day' FROM generate_series(0,99999)i`,
      [String(i)],
    );
  await q("ANALYZE");
  const read =
    'SELECT e.delta,e.created FROM "Entry" e JOIN "Card" c ON e.card=c.id WHERE c.owner=$1 AND e.created>=now()-interval \'30 days\' ORDER BY e.created DESC LIMIT 8';
  console.log((await q("EXPLAIN (ANALYZE,BUFFERS) " + read, ["a20"])).rows);
  const work = (i) => {
    const k = (i * 7919) % 100000,
      args = ["a" + (k % 1000), "c" + k];
    if (i % 10 === 0)
      return q(
        `WITH updated AS (UPDATE "Card" SET points=points+1 WHERE owner=$1 AND id=$2 AND NOT revoked RETURNING id) INSERT INTO "Entry"(id,card,delta,reason) SELECT gen_random_uuid()::text,id,1,'test' FROM updated`,
        args,
      );
    if (i % 5 === 1) return q(read, args.slice(0, 1));
    return q(
      'SELECT label,points,stamps FROM "Card" JOIN "Pass" ON id=card WHERE owner=$1 AND id=$2 AND NOT revoked',
      args,
    );
  };
  await Promise.all(Array.from({ length: 500 }, (_, i) => work(i)));
  for (const clients of [100, 250, 500]) {
    const times = [],
      start = performance.now(),
      cpu = process.cpuUsage();
    let errors = 0;
    await Promise.all(
      Array.from({ length: clients }, async (_, i) => {
        for (let n = 0; n < 10000 / clients; n++) {
          const t = performance.now();
          try {
            const res = await work(i + n * clients);
            assert.ok(res.rowCount > 0);
          } catch (e) {
            if (!errors) console.log(e.message);
            errors++;
          }
          times.push(performance.now() - t);
        }
      }),
    );
    const elapsed = performance.now() - start,
      usage = process.cpuUsage(cpu);
    times.sort((a, b) => a - b);
    const pct = (n) =>
      +times[Math.ceil((times.length * n) / 100) - 1].toFixed(2);
    const row = {
      clients,
      queries: times.length,
      errors,
      ms: Math.round(elapsed),
      qps: Math.round((times.length * 1000) / elapsed),
      p50: pct(50),
      p95: pct(95),
      p99: pct(99),
      nodeCpuMs: Math.round((usage.user + usage.system) / 1000),
      rssPeakKiB: process.resourceUsage().maxRSS,
    };
    results.push(row);
    console.log(row);
  }
  writeFileSync(".local/v4/results.json", JSON.stringify(results));
} finally {
  await pool.end();
}
