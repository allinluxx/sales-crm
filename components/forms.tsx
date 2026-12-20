import { LEVELS, URGENCY } from "@/lib/tasks";
import { addTask, claim, moveDeal } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { STAGES, label, type Deal, type Member } from "@/lib/types";
import { today } from "@/lib/utils";

export function ClaimButton({ deal }: { deal: Deal }) {
  return (
    <form action={claim}>
      <input type="hidden" name="deal" value={deal.id} />
      <Button>Claim</Button>
    </form>
  );
}

export function StageForm({ deal }: { deal: Deal }) {
  return (
    <form action={moveDeal} className="space-y-2">
      <input type="hidden" name="deal" value={deal.id} />
      <input type="hidden" name="reload" value="1" />
      <div className="flex gap-2">
        <select name="stage" defaultValue={deal.stage} aria-label="Stage" className="field flex-1">
          {STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <Button variant="secondary">Save</Button>
      </div>
      <input name="reason" defaultValue={deal.lost_reason} placeholder="Reason (only if lost)" aria-label="Reason, if lost" className="field w-full" />
    </form>
  );
}

export function TaskForm({ company, team, me }: { company?: string; team: Member[]; me: Member }) {
  return (
    <form action={addTask} className="flex flex-wrap gap-2">
      <input type="hidden" name="company" value={company ?? ""} />
      <input name="title" required placeholder="What needs doing next?" aria-label="Task" className="field min-w-48 flex-1" />
      <input type="date" name="due" required defaultValue={today()} aria-label="Due" className="field" />
      <select name="urgency" defaultValue="normal" aria-label="Urgency" className="field">
        {LEVELS.map((l) => <option key={l} value={l}>{URGENCY[l]}</option>)}
      </select>
      <select name="owner" defaultValue={me.id} aria-label="Who" className="field">
        {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <Button variant="secondary">Add task</Button>
    </form>
  );
}
