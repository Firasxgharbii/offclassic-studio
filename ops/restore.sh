#!/usr/bin/env bash
set -euo pipefail
: "${PGSERVICE:?Specify a pg_service.conf entry on an isolated restore cluster}"
[[ "$PGSERVICE" == restore_* && "$#" == 1 ]]
sha256sum -c "$1.sha256"
db="restore_$(date -u +%Y%m%d%H%M%S)_$$"
createdb --no-password "$db"
pg_restore --single-transaction --no-owner --no-privileges --no-password --dbname="$db" "$1"
psql -X -d "$db" -v ON_ERROR_STOP=1 -c 'SELECT (SELECT count(*) FROM "Account") AS accounts,(SELECT count(*) FROM "Pass") AS members,(SELECT count(*) FROM "Card") AS cards,(SELECT count(*) FROM "Entry") AS operations;'
printf '{"event":"restore_completed","database":"%s"}\n' "$db"
