#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGSERVICE:?Specify a pg_service.conf entry}"
: "${BACKUP_PATH:?Specify a private backup directory}"
mkdir -p "$BACKUP_PATH"
dest="$BACKUP_PATH/loyalty-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
pg_dump --no-password --format=custom --file="$dest.partial"
pg_restore --list "$dest.partial" >/dev/null
mv -- "$dest.partial" "$dest"
sha256sum "$dest" > "$dest.sha256"
printf '{"event":"backup_completed","bytes":%s}\n' "$(stat -c %s "$dest")"
