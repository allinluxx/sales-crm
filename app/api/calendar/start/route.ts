import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { CALENDAR_SCOPE } from "@/lib/calendars";
import { consentUrl } from "@/lib/gmail";
import { session } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await session();
  const origin = new URL(request.url).origin;
  try {
    const state = randomUUID();
    const response = NextResponse.redirect(consentUrl(`${origin}/api/calendar/callback`, state, CALENDAR_SCOPE));
    response.cookies.set("calendar_state", state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/calendar" });
    return response;
  } catch (error) {
    return NextResponse.redirect(`${origin}/settings?error=${encodeURIComponent(`Google Calendar is not set up yet. ${(error as Error).message.replace("Email is not set up: ", "")}`)}`);
  }
}
