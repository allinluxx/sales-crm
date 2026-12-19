import { checkEmail, sendEmail } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { Contact } from "@/lib/types";

export function EmailForm({ company, contacts }: { company: string; contacts: Contact[] }) {
  return (
    <>
      <form action={sendEmail} className="space-y-2 text-sm">
        <input type="hidden" name="company" value={company} />
        <select name="contact" aria-label="To" className="field w-full">
          {contacts.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
        </select>
        <input name="subject" required placeholder="Subject" aria-label="Subject" className="field w-full" />
        <textarea name="body" required placeholder="Message" aria-label="Message" rows={6} className="field w-full" />
        <Button>Send</Button>
      </form>
      <form action={checkEmail}>
        <input type="hidden" name="company" value={company} />
        <Button size="sm" variant="secondary">Check for replies</Button>
      </form>
    </>
  );
}
