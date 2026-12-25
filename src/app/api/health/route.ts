import { query } from "@/server/database";
export const dynamic = "force-dynamic";
export async function GET() {
  const started = Date.now();
  try {
    await query('SELECT 1 FROM "Control" LIMIT 1');
    return Response.json(
      { ready: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    console.error(
      JSON.stringify({
        event: "database_unavailable",
        ms: Date.now() - started,
      }),
    );
    return Response.json(
      { ready: false },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
