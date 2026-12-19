import Link from "next/link";
import { toggleTask } from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Company, Member, Task } from "@/lib/types";
import { day, today } from "@/lib/utils";

/** Overdue first. With done tasks, the button puts them back. */
export function TaskList({ tasks, team, companies = [], empty = "Nothing to do." }: { tasks: Task[]; team: Member[]; companies?: Company[]; empty?: string }) {
  if (tasks.length === 0) return <p className="card text-sm text-muted">{empty}</p>;
  return (
    <ul className="card divide-y divide-line p-0">
      {[...tasks].sort((a, b) => a.due.localeCompare(b.due)).map((t) => {
        const company = companies.find((c) => c.id === t.company_id);
        return (
          <li key={t.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className={t.done ? "text-sm text-muted line-through" : "text-[15px] font-medium"}>{t.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                {!t.done && <Badge variant={t.due < today() ? "red" : "slate"}>{t.due < today() ? "Overdue " : ""}{day(t.due)}</Badge>}
                {company && <Link href={`/companies/${company.id}`} className="font-medium text-brand-800">{company.name}</Link>}
                <span>{team.find((m) => m.id === t.owner_id)?.name}</span>
              </p>
            </div>
            <form action={toggleTask}>
              <input type="hidden" name="task" value={t.id} />
              <input type="hidden" name="done" value={String(!t.done)} />
              <Button variant="quiet">{t.done ? "Undo" : "Done"}</Button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
