import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { consentUrl } from "@/lib/gmail";
import { session } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await session();
  const origin = new URL(request.url).origin;
  try {
    const state = randomUUID();
    const response = NextResponse.redirect(consentUrl(`${origin}/api/gmail/callback`, state));
    response.cookies.set("gmail_state", state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/gmail" });
    return response;
  } catch (error) {
    return NextResponse.redirect(`${origin}/settings?error=${encodeURIComponent((error as Error).message)}`);
  }
}
