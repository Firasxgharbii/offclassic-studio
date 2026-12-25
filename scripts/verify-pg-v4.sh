#!/bin/bash
set -euo pipefail
export PATH="$PWD/.local/v4/pg/usr/lib/postgresql/14/bin:$PATH" PGHOST="$PWD/.local/v4/s" PGPORT=5619 PGUSER="$(id -un)"
unset PGSERVICE PGPASSWORD DATABASE_URL
data=.local/v4/data
pg_ctl -D "$data" -l .local/v4/pg.log start
trap 'pg_ctl -D "$data" stop -m fast' EXIT
export PGSERVICEFILE="$PWD/.local/v4/services" BACKUP_PATH="$PWD/.local/v4/backup-$$"
source_db=$(psql -XAtd postgres -c "select datname from pg_database where datname ~ '^bench[0-9]+$' order by oid desc limit 1")
[[ "$source_db" =~ ^bench[0-9]+$ ]]
printf '[bench]\nhost=%s\nport=5619\ndbname=%s\n[restore_local]\nhost=%s\nport=5619\ndbname=postgres\n' "$PGHOST" "$source_db" "$PGHOST" > "$PGSERVICEFILE"
PGSERVICE=bench bash ops/backup.sh
PGSERVICE=restore_local bash ops/restore.sh "$BACKUP_PATH"/*.dump
export PGDATABASE=qa$$
createdb "$PGDATABASE"
for f in prisma/migrations/*/migration.sql; do psql -qX -v ON_ERROR_STOP=1 -f "$f"; done
node --input-type=module <<'JS'
import pg from 'pg'
import assert from 'node:assert/strict'
const pool=new pg.Pool({max:8})
const q=s=>pool.query(s)
await q(`INSERT INTO "Account"(id,email,hash,company) VALUES('qa','test@example.invalid','x','QA');
INSERT INTO "Tier" VALUES ('qa','{"limits":{"cards":1}}');
INSERT INTO "Contract"(owner,tier,state) VALUES ('qa','qa','active');`)
const results=await Promise.allSettled(Array.from({length:32},()=>q(`INSERT INTO "Card"(id,owner,label) VALUES(gen_random_uuid()::text,'qa','QA')`)))
assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
assert.equal(results.filter(r=>r.reason?.code==='P4002').length,31)
await q(`INSERT INTO "Benefit"(id,card,source,label,expires) SELECT 'a',id,'qa','QA',now()+interval '1 day' FROM "Card"`)
const taken=await Promise.all(Array.from({length:32},()=>q(`UPDATE "Benefit" SET used=now() WHERE id='a' AND used IS NULL AND expires>now() RETURNING id`)))
assert.equal(taken.reduce((n,r)=>n+r.rowCount,0),1)
console.log('32 quota attempts and 32 redemptions: one success each')
await pool.end()
JS
