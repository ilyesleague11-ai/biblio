import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runMaintenance } from "@/server/services/maintenance";
import { toResponse } from "@/server/http";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/** Planification externe (cron, Task Scheduler…) : curl -X POST -H "Authorization: Bearer $CRON_SECRET" .../api/cron/maintenance */
export async function POST(req: Request) {
  try {
    if (!authorized(req)) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    return NextResponse.json({ data: await runMaintenance() });
  } catch (e) {
    return toResponse(e);
  }
}
