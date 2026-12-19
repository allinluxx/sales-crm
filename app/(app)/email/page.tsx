import Link from "next/link";
import { checkEmail } from "@/app/actions";
import { Problem } from "@/components/flash";
import { PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { mailbox } from "@/lib/mailbox";
import { session } from "@/lib/store";
import { isDemo } from "@/lib/supabase";

export default async function Email() {
  const { me } = await session();
  let box = null;
  let problem;
  try {
    box = await mailbox(me);
  } catch (e) {
    problem = (e as Error).message;
  }
  return (
    <>
      <PageTitle title="Email" sub="Your own Gmail. Only mail to or from a contact in the CRM is read." />
      <Problem message={problem} />
      <div className="card space-y-3 text-sm">
        <p>{isDemo ? "Practice mailbox. Emails are recorded but never sent." : box ? `Connected as ${box.email}` : "Not connected yet."}</p>
        {!isDemo && <p><Link href="/settings" className="font-medium text-brand-800">Manage the connection in Settings</Link></p>}
        {box && (
          <form action={checkEmail}>
            <input type="hidden" name="back" value="/email" />
            <Button size="sm">Check for new email</Button>
          </form>
        )}
      </div>
      <p className="text-sm text-muted">Emails filed on a company page, subject and first lines, are visible to everyone on the team.</p>
    </>
  );
}
