#!/bin/bash
set -eu
test -f prisma/migrations/007_operations/migration.sql
export PATH="$PWD/.local/v4/pg/usr/lib/postgresql/14/bin:$PATH" PGHOST="$PWD/.local/v4/s" PGPORT=5619 PGDATABASE=bench$$ PGUSER="$(id -un)"
unset PGSERVICE PGPASSWORD
data=.local/v4/data
if ! pg_ctl -D "$data" status; then pg_ctl -D "$data" -l .local/v4/pg.log start; fi
trap 'pg_ctl -D "$data" stop -m fast' EXIT
createdb "$PGDATABASE"
for f in prisma/migrations/*/migration.sql; do psql -qX -v ON_ERROR_STOP=1 -f "$f"; done
node scripts/load-v4.mjs
dump=".local/v4/$PGDATABASE.dump"
pg_dump -Fc -f "$dump"
createdb "restore$$"
pg_restore -e -d "restore$$" "$dump"
verify='SELECT (SELECT count(*) FROM "Account"),(SELECT count(*) FROM "Pass"),(SELECT sum(points) FROM "Card"),count(*),sum(delta),sum(hashtext(id||card||reason)) FROM "Entry"'
original=$(psql -XAtc "$verify")
restored=$(psql -XAt -d "restore$$" -c "$verify")
echo "$original / $restored"
test "$original" = "$restored"
psql -XAtc 'SELECT pg_size_pretty(pg_database_size(current_database()))'
du -h "$dump"
