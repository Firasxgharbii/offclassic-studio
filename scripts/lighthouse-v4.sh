#!/bin/bash
set -eu
measure=.local/v4/measurement
export STUDIO_TEST=1 STUDIO_LOCAL=1 NEXT_TELEMETRY_DISABLED=1 STUDIO_ORIGIN=http://127.0.0.1:35498 DATABASE_URL='' CHROME_PATH=/usr/bin/google-chrome
node_modules/.bin/next start -p 35498 -H 127.0.0.1 > .local/v4/light-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 1 25);do if curl -fsS "$STUDIO_ORIGIN/api/health" 2>/dev/null; then break;fi;sleep 1;done
kill -0 "$server"
for preset in mobile desktop;do
 extra=()
 if [ "$preset" = desktop ];then extra=(--preset=desktop);fi
 "$measure/node_modules/.bin/lighthouse" "$STUDIO_ORIGIN/loyalty-studio" --quiet --chrome-flags="--headless --disable-dev-shm-usage --disable-background-networking" --only-categories=performance,accessibility,best-practices --output=json --output-path="$measure/$preset.json" "${extra[@]}"
 node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1]));console.log(process.argv[1],Object.fromEntries(Object.entries(r.categories).map(([k,v])=>[k,Math.round(100*v.score)])));console.log(r.categories.accessibility.auditRefs.filter(({id})=>r.audits[id].score===0).map(r=>r.id))' "$measure/$preset.json"
done
