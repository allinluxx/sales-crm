import { addChecklist, addTask, saveProspect, toggleTask } from "@/app/actions";
import { Fold } from "@/components/page";
import { Button } from "@/components/ui/button";
import { dealTimeline, onboardingSteps } from "@/lib/client-journey";
import type { Company, Task } from "@/lib/types";
import { cn, day, today } from "@/lib/utils";

/** For a company not won yet: what they use now, and when each step needs to happen. */
export function DealTimeline({ company }: { company: Company }) {
  const steps = company.contract_end ? dealTimeline(company.contract_end) : [];
  const late = steps.length > 0 && steps[3].by < today();
  return (
    <section className="card space-y-3 text-sm">
      <h2 className="font-semibold">Deal timeline</h2>
      <form key={`${company.current_system}${company.contract_end}`} action={saveProspect} className="space-y-2">
        <input type="hidden" name="company" value={company.id} />
        <label className="block space-y-1">System they use now<input name="current_system" defaultValue={company.current_system} className="field w-full" /></label>
        <label className="block space-y-1">Their contract ends<input name="contract_end" type="date" defaultValue={company.contract_end ?? ""} className="field w-full" /></label>
        <Button variant="secondary">Save</Button>
      </form>
      {steps.length === 0 ? (
        <p className="text-muted">Add the date their contract ends to see when to do each step.</p>
      ) : (
        <>
          <ol className="space-y-2">
            {steps.map((s) => (
              <li key={s.step} className={cn("flex justify-between gap-3 border-l-2 pl-3", s.by < today() ? "border-line text-muted" : "border-brand")}>
                <span>{s.step}</span><span className="tabular-nums">{day(s.by)}</span>
              </li>
            ))}
          </ol>
          {late && <p className="text-red-700">The usual decision date has passed, so going live in time will be tight.</p>}
          <form action={addTask}>
            <input type="hidden" name="company" value={company.id} />
            <input type="hidden" name="title" value={`Book a discovery call with ${company.name}`} />
            <input type="hidden" name="due" value={steps[0].by > today() ? steps[0].by : today()} />
            <Button variant="secondary">Remind me when to start</Button>
          </form>
        </>
      )}
    </section>
  );
}

export function Onboarding({ company, tasks }: { company: Company; tasks: Task[] }) {
  const steps = onboardingSteps(tasks, company.id);
  const finished = steps.filter((t) => t.done).length;
  const title = steps.length ? `Onboarding · ${finished} of ${steps.length} done` : "Onboarding";
  return (
    <Fold open={finished < steps.length || !steps.length} title={title}>
      {steps.length > 0 && <progress value={finished} max={steps.length} aria-label="Onboarding progress" className="h-2 w-full accent-brand" />}
      <ul className="text-sm">
        {steps.map((t) => (
          <li key={t.id}>
            <form action={toggleTask}>
              <input type="hidden" name="task" value={t.id} />
              <input type="hidden" name="done" value={String(!t.done)} />
              <button aria-pressed={t.done} className="flex min-h-9 w-full items-center gap-2 text-left max-sm:min-h-11">
                <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded border", t.done ? "border-brand bg-brand text-white" : "border-line")}>{t.done && "✓"}</span>
                <span className={cn(t.done && "text-muted line-through")}>{t.title}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
      {!steps.length && (
        <form action={addChecklist}>
          <input type="hidden" name="company" value={company.id} />
          <Button variant="secondary">Add onboarding checklist</Button>
        </form>
      )}
    </Fold>
  );
}
