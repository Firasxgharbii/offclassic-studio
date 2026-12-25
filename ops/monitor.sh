#!/usr/bin/env bash
set -eu
trap 'logger -p daemon.err -t offclassic "{\"event\":\"health_failed\"}"' ERR
curl -fsS --max-time 8 http://127.0.0.1:3000/api/health >/dev/null
systemctl is-active --quiet offclassic-wallet
failures=$(psql -XAtw -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM \"WalletJob\" WHERE attempt>=8 OR due<now()-interval '15 minutes'")
if [[ "$failures" != "0" ]]; then
 logger -p daemon.err -t offclassic "{\"event\":\"wallet_backlog\",\"jobs\":$failures}"
 exit 1
fi
