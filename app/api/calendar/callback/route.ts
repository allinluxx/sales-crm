import { NextResponse, type NextRequest } from "next/server";
import { connectGoogle } from "@/lib/calendars";
import { session } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { me } = await session();
  const url = request.nextUrl;
  const back = (query: string) => {
    const response = NextResponse.redirect(`${url.origin}/settings?${query}`);
    response.cookies.delete({ name: "calendar_state", path: "/api/calendar" });
    return response;
  };
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  // The state must match the one this browser was given, so nobody else's calendar can be attached.
  if (!code || !state || state !== request.cookies.get("calendar_state")?.value) return back("error=Google+Calendar+was+not+connected");
  try {
    await connectGoogle(me, code, `${url.origin}/api/calendar/callback`);
    return back("done=Google+Calendar+connected");
  } catch (error) {
    console.error("Calendar connect failed:", (error as Error).message);
    return back(`error=${encodeURIComponent((error as Error).message)}`);
  }
}
