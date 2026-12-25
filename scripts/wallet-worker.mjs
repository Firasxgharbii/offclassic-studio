import { createJiti } from "jiti";
import { setTimeout as wait } from "node:timers/promises";
if (!process.env.DATABASE_URL) throw Error("Dedicated PostgreSQL required");
const { processJob, refreshExpired } = await createJiti(import.meta.url, {
  fsCache: false,
}).import("../src/server/jobs.ts");
let check = 0,
  done = false;
process.on("SIGTERM", () => {
  done = true;
});
while (!done) {
  try {
    if (Date.now() > check) {
      await refreshExpired();
      check = Date.now() + 60000;
    }
    if (!(await processJob())) await wait(1500);
  } catch {
    console.error(JSON.stringify({ event: "wallet_worker_error" }));
    await wait(5000);
  }
}
