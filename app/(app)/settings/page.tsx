import { BookingHours } from "@/components/booking-hours";
import Link from "next/link";
import { connectCal, disconnectCalendar, signOut } from "@/app/actions";
import { Problem } from "@/components/flash";
import { PageTitle } from "@/components/page";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui/button";
import { buttonClass } from "@/components/ui/button-class";
import { account, hours } from "@/lib/calendars";
import { mailbox } from "@/lib/mailbox";
import { session } from "@/lib/store";
import { isDemo } from "@/lib/supabase";

function Disconnect({ which }: { which: "cal" | "google" }) {
  return (
    <form action={disconnectCalendar}>
      <input type="hidden" name="which" value={which} />
      <Button variant="secondary">Disconnect</Button>
    </form>
  );
}

export default async function Settings() {
  const { me } = await session();
  const saved = await account(me);
  let box = null;
  let week = null;
  let problem;
  try {
    box = await mailbox(me);
    week = await hours(me);
  } catch (e) {
    problem = (e as Error).message;
  }

  return (
    <>
      <PageTitle title="Settings" sub="Your own connections and preferences. Nobody else sees yours." />
      <Problem message={problem} />

      <h2 className="heading">Connections</h2>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="card space-y-3 text-sm">
          <h3 className="font-semibold">Google Calendar</h3>
          {saved?.google_secret ? (
            <>
              <p>Connected as {saved.google_email}.</p>
              <Disconnect which="google" />
            </>
          ) : (
            <>
              <p className="text-muted">The CRM shows your events, and adds one only when you save a meeting.</p>
              <p><a href="/api/calendar/start" className={buttonClass()}>Connect Google Calendar</a></p>
            </>
          )}
        </section>

        <section className="card space-y-3 text-sm">
          <h3 className="font-semibold">Gmail</h3>
          <p className={box ? undefined : "text-muted"}>{isDemo ? "Practice mailbox. Emails are recorded but never sent." : box ? `Connected as ${box.email}.` : "Only mail to or from a contact in the CRM is read."}</p>
          {box && <p><Link href="/email" className="font-medium text-brand-800">Open email</Link></p>}
          {!isDemo && <p><a href="/api/gmail/start" className={buttonClass(box ? "secondary" : "primary")}>{box ? "Connect again" : "Connect Gmail"}</a></p>}
        </section>

        <section className="card space-y-3 text-sm">
          <h3 className="font-semibold">Cal.com</h3>
          {saved?.cal_secret ? (
            <>
              <p>Connected.</p>
              <Disconnect which="cal" />
            </>
          ) : (
            <form action={connectCal} className="space-y-2">
              <p className="text-muted">In Cal.com, go to Settings, then Security, make an API key and paste it here. It is stored encrypted.</p>
              <input name="key" type="password" required autoComplete="off" placeholder="cal_live_..." aria-label="Cal.com API key" className="field w-full" />
              <Button>Connect Cal.com</Button>
            </form>
          )}
        </section>
      </div>

      <h2 className="heading">Booking hours</h2>
      <BookingHours week={week} />

      <h2 className="heading">This device</h2>
      <section className="card flex items-center justify-between gap-3 text-sm">
        <p>Light or dark</p>
        <ThemeSwitch />
      </section>

      <h2 className="heading">Account</h2>
      <section className="card flex items-center justify-between gap-3 text-sm">
        <p>{me.name}</p>
        {isDemo ? <p className="text-muted">Practice mode, so there is nothing to sign out of.</p> : (
          <form action={signOut}><Button variant="secondary">Sign out</Button></form>
        )}
      </section>
    </>
  );
}
