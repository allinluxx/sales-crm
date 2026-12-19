// A meeting, filled in the way Google Calendar does it. Used on a company and on the calendar.
import { sendInvite } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/utils";

export type Guest = { email: string; name: string };

export function InviteForm({ token, company, title = "", guests = "", date, known }: { token: string; company?: string; title?: string; guests?: string; date?: string; known: Guest[] }) {
  return (
    <form action={sendInvite} className="space-y-2 text-sm">
      {company && <input type="hidden" name="company" value={company} />}
      {/* Names the event, so sending the same form twice cannot invite them twice. */}
      <input type="hidden" name="token" value={token} />
      <input name="title" required defaultValue={title} placeholder="Add title" aria-label="Title" className="field w-full" />
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" name="date" required min={today()} defaultValue={date} aria-label="Date" className="field" />
        <input type="time" name="start" required defaultValue="10:00" aria-label="Starts, UK time" className="field" />
        <span className="text-muted">to</span>
        <input type="time" name="end" required defaultValue="10:30" aria-label="Ends, UK time" className="field" />
      </div>
      <input type="email" name="guests" multiple list="known-guests" defaultValue={guests} placeholder="Add guests (email addresses, separated by commas)" aria-label="Guests" className="field w-full" />
      <datalist id="known-guests">
        {/* Two contacts can share an address, such as a general inbox. */}
        {[...new Map(known.map((g) => [g.email, g])).values()].map((g) => <option key={g.email} value={g.email}>{g.name}</option>)}
      </datalist>
      <label className="flex min-h-9 items-center gap-2"><input type="checkbox" name="meet" defaultChecked className="size-4" /> Add Google Meet video call</label>
      <textarea name="message" rows={2} placeholder="Add a description" aria-label="Description" className="field w-full" />
      <p className="text-muted">Times are UK time. It goes in your calendar, and any guests are emailed an invite straight away.</p>
      <Button>Save</Button>
    </form>
  );
}
