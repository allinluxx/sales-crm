import { NextResponse } from "next/server";
import { run, settings } from "@/lib/chase";
import { serviceStore } from "@/lib/store";
import { today } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Called once a day by the host's scheduler, with the secret in CRON_SECRET. Does nothing unless automatic chasing is switched on. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const store = serviceStore();
  if (!(await settings(store)).auto) return NextResponse.json({ sent: [], problems: [], note: "Automatic chasing is off" });
  const result = await run(store, today());
  if (result.problems.length) console.error("Chase problems:", result.problems.join("; "));
  return NextResponse.json(result);
}
