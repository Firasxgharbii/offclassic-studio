import { PGlite } from "@electric-sql/pglite";
import { existsSync } from "node:fs";
const id = process.argv[2];
if (!existsSync(".local/studio/PG_VERSION") || !id)
  throw Error("Stop local server and supply a registered account UUID");
const db = new PGlite(".local/studio");
try {
  const { rows } = await db.query(
    'UPDATE "Account" SET role=$2 WHERE id=$1 RETURNING id',
    [id, "admin"],
  );
  if (!rows.length) throw Error("Unknown account");
  console.log("Local administrator", rows[0].id);
} finally {
  await db.close();
}
