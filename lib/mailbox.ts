// The signed-in person's own Gmail. In demo mode nothing leaves the machine.
import * as gmail from "@/lib/gmail";
import { serviceStore } from "@/lib/store";
import { isDemo } from "@/lib/supabase";
import type { Member } from "@/lib/types";

export async function mailbox(me: Member) {
  if (isDemo) {
    const email = "you@example.com";
    return {
      email,
      send: async (to: string, subject: string, body: string): Promise<gmail.Mail> => ({ id: crypto.randomUUID(), from: email, to, subject, date: new Date().toISOString(), snippet: body.slice(0, 200) }),
      search: async (): Promise<gmail.Mail[]> => [],
    };
  }
  // Only ever the row belonging to the person asking.
  const account = (await serviceStore().list("email_accounts")).find((a) => a.id === me.id);
  if (!account) return null;
  return {
    email: account.email,
    send: (to: string, subject: string, body: string) => gmail.send(account.secret, to, subject, body),
    search: (addresses: string[]) => gmail.search(account.secret, addresses),
  };
}
