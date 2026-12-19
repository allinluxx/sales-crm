import { NextResponse, type NextRequest } from "next/server";
import { connect } from "@/lib/gmail";
import { serviceStore, session } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { me } = await session();
  const url = request.nextUrl;
  const back = (query: string) => {
    const response = NextResponse.redirect(`${url.origin}/settings?${query}`);
    response.cookies.delete({ name: "gmail_state", path: "/api/gmail" });
    return response;
  };
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  // The state must match the one this browser was given, so nobody else's mailbox can be attached.
  if (!code || !state || state !== request.cookies.get("gmail_state")?.value) return back("error=Gmail+was+not+connected");
  try {
    const account = await connect(code, `${url.origin}/api/gmail/callback`);
    const store = serviceStore();
    const existing = (await store.list("email_accounts")).find((a) => a.id === me.id);
    if (existing) await store.update("email_accounts", me.id, account);
    else await store.insert("email_accounts", { id: me.id, ...account });
    return back("done=Gmail+connected");
  } catch (error) {
    console.error("Gmail connect failed:", (error as Error).message);
    return back(`error=${encodeURIComponent((error as Error).message)}`);
  }
}
