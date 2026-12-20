import Link from "next/link";
import { Summary } from "@/components/summary";
import { ClaimButton, TaskForm } from "@/components/forms";
import { Fold, PageTitle } from "@/components/page";
import { TaskList } from "@/components/task-list";
import { session } from "@/lib/store";
import { onToday } from "@/lib/tasks";
import { today } from "@/lib/utils";

export default async function Today() {
  const { store, me } = await session();
  const [team, tasks, deals, companies, activities, targets] = await Promise.all([store.list("team"), store.list("tasks"), store.list("deals"), store.list("companies"), store.list("activities"), store.list("targets")]);
  const open = tasks.filter((t) => !t.done);
  const mine = open.filter((t) => t.owner_id === me.id);
  const due = mine.filter((t) => onToday(t, today()));
  const later = mine.filter((t) => !onToday(t, today()));
  const urgent = due.filter((t) => t.urgency === "urgent").length;
  const others = open.filter((t) => t.owner_id !== me.id);
  const done = tasks.filter((t) => t.done && t.owner_id === me.id).slice(-10);
  const unclaimed = deals.filter((d) => !d.owner_id && d.stage !== "lost");
  const list = { team, companies };

  return (
    <>
      <PageTitle title="Today" sub={due.length ? `${due.length} to do today${urgent ? `, ${urgent} urgent` : ""}` : "You are up to date."} />
      {/* The cards sit below the tasks on a phone, where the day comes first. */}
      <div className="flex flex-col gap-6">
        <Summary deals={deals} companies={companies} tasks={tasks} activities={activities} targets={targets} />
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">To do</h2>
            <TaskList tasks={due} {...list} empty="Nothing due today. Claim a lead or find new ones." />
            <TaskForm team={team} me={me} />
            {later.length > 0 && <Fold title={`Coming up (${later.length})`}><TaskList tasks={later} {...list} /></Fold>}
            {others.length > 0 && <Fold title={`Other people's tasks (${others.length})`}><TaskList tasks={others} {...list} /></Fold>}
            {done.length > 0 && <Fold title="Recently done"><TaskList tasks={done} {...list} /></Fold>}
          </div>
          <section className="card space-y-3">
            <h2 className="text-sm font-semibold">New leads with no owner</h2>
            {unclaimed.slice(0, 5).map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2">
                <Link href={`/companies/${d.company_id}`} className="min-w-0 truncate text-sm font-medium">{companies.find((c) => c.id === d.company_id)?.name}</Link>
                <ClaimButton deal={d} />
              </div>
            ))}
            {unclaimed.length === 0 && <p className="text-sm text-muted">Every lead has an owner.</p>}
            <p className="flex gap-4 border-t border-line pt-3 text-sm font-medium text-brand-800">
              {unclaimed.length > 5 && <Link href="/leads">See all {unclaimed.length}</Link>}
              <Link href="/generate">Find more leads</Link>
              <Link href="/email">Check email</Link>
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
