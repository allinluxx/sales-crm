"use client";

import { useState } from "react";
import { addCallTasks } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { actionsFromNotes } from "@/lib/client-journey";
import type { Member } from "@/lib/types";
import { today } from "@/lib/utils";

const first = (name: string) => name.split(" ")[0].toLowerCase();

/** Paste the notes from a call, check what was found, and save the ticked lines as tasks. */
export function CallNotes({ company, team, me }: { company: string; team: Member[]; me: string }) {
  const [notes, setNotes] = useState("");
  const found = actionsFromNotes(notes);
  // A line marked with someone outside the team is theirs to do, so it starts unticked.
  const ownerOf = (who: string) => (who ? team.find((m) => first(m.name) === first(who))?.id : me);

  return (
    <form action={addCallTasks} className="space-y-3 text-sm">
      <input type="hidden" name="company" value={company} />
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} aria-label="Call notes" placeholder="Paste the notes or summary from the call" className="field w-full" />
      {notes.trim() && !found.length && <p className="text-muted">No action points found. Start each one with a dash.</p>}
      {found.length > 0 && (
        // The key ticks the right boxes again when the notes change.
        <ul key={notes} className="space-y-2">
          {found.map(({ who, title }, i) => (
            <li key={i}>
              <label className="flex min-h-9 items-start gap-2 max-sm:min-h-11">
                <input type="checkbox" name="pick" value={i} defaultChecked={Boolean(ownerOf(who))} className="mt-1 size-4 shrink-0" />
                <span>{title}{who && <span className="text-muted"> · {who}</span>}</span>
              </label>
              <input type="hidden" name={`title-${i}`} value={ownerOf(who) ? title : `${who}: ${title}`} />
              <input type="hidden" name={`owner-${i}`} value={ownerOf(who) ?? me} />
            </li>
          ))}
        </ul>
      )}
      {found.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">Due <input type="date" name="due" required defaultValue={today()} className="field" /></label>
          <Button>Add ticked as tasks</Button>
        </div>
      )}
    </form>
  );
}
