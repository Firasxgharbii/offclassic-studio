import { query } from "./database";
import { syncPass } from "./passes";

type Job = {
  card: string;
  provider: string;
  generation: string;
  attempt: number;
  lease: Date;
};
export async function processJob(send = syncPass) {
  const [job] = await query<Job>(`WITH next AS (
SELECT card,provider FROM "WalletJob" WHERE due<=now() AND attempt<8 AND (lease IS NULL OR lease<now())
ORDER BY due FOR UPDATE SKIP LOCKED LIMIT 1)
UPDATE "WalletJob" j SET lease=date_trunc('milliseconds',clock_timestamp())+interval '3 minutes',attempt=attempt+1
FROM next WHERE j.card=next.card AND j.provider=next.provider RETURNING j.*`);
  if (!job) return false;
  const key = [job.card, job.provider, job.generation, job.lease];
  try {
    await send(job.card, job.provider);
    await query(
      'DELETE FROM "WalletJob" WHERE card=$1 AND provider=$2 AND generation=$3 AND lease=$4',
      key,
    );
  } catch {
    await query(
      `UPDATE "WalletJob" SET due=now()+interval '1 second' * $5::int, error='provider_error',lease=NULL WHERE card=$1 AND provider=$2 AND generation=$3 AND lease=$4`,
      [...key, Math.min(3600, 30 * 2 ** (job.attempt - 1))],
    );
    console.error(
      JSON.stringify({
        event: "wallet_failure",
        provider: job.provider,
        attempt: job.attempt,
        terminal: job.attempt >= 8,
      }),
    );
  }
  await query(
    'UPDATE "WalletJob" SET lease=NULL WHERE card=$1 AND provider=$2 AND generation<>$3 AND lease=$4',
    key,
  );
  return true;
}
export async function refreshExpired() {
  await query(`INSERT INTO "WalletJob"(card,provider) SELECT DISTINCT b.card,t.provider FROM "Benefit" b JOIN "WalletTarget" t ON b.card=t.card WHERE b.used IS NULL AND b.expires<=now() AND b.expires>COALESCE((SELECT (value#>>'{}')::timestamptz FROM "Control" WHERE id='expiryCursor'),now()-interval '1 day')
ON CONFLICT(card,provider) DO UPDATE SET generation="WalletJob".generation+1,due=now(),attempt=0,error=null`);
  await query(
    `INSERT INTO "Control" VALUES('expiryCursor',to_jsonb(now()-interval '5 seconds')) ON CONFLICT(id) DO UPDATE SET value=excluded.value`,
  );
}
