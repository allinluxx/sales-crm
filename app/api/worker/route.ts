import { timingSafeEqual } from "node:crypto";
import { nextRun, report } from "@/lib/intake";
import { serviceStore } from "@/lib/store";
import { isDemo } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function allowed(request: Request) {
  const token = process.env.WORKER_TOKEN || (isDemo ? "practice" : "");
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${token}`);
  return Boolean(token) && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  if (!allowed(request)) return Response.json({ error: "Not allowed" }, { status: 401 });
  const body = await request.json();
  // Made-up practice leads must never reach the real database.
  if (body.practice && !isDemo) return Response.json({ error: "Practice mode only works on made-up data" }, { status: 400 });
  const store = serviceStore();
  if (body.action === "next") return Response.json({ run: await nextRun(store) });
  if (body.action === "report") return Response.json(await report(store, body.run, body));
  return Response.json({ error: "Unknown action" }, { status: 400 });
}
