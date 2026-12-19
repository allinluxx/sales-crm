import { MoneyTabs } from "@/components/money-tabs";
import { PageTitle } from "@/components/page";
import { session } from "@/lib/store";
import { WON } from "@/lib/types";
import { money } from "@/lib/utils";

const PERIODS = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days" };

export default async function Performance({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { store, me } = await session();
  const asked = (await searchParams).days;
  const days = asked && asked in PERIODS ? (asked as keyof typeof PERIODS) : "30";
  const since = new Date(Date.now() - Number(days) * 86_400_000).toISOString();
  const [team, deals, activities] = await Promise.all([store.list("team"), store.list("deals"), store.list("activities")]);
  // The owner sees everyone. Anyone else sees their own results.
  const people = me.role === "owner" ? team : [me];

  return (
    <>
      <PageTitle title="Performance" sub={me.role === "owner" ? "Everyone's work" : "Your work"} />
      <MoneyTabs current="/performance" />
      <nav className="flex gap-3 text-sm">
        {Object.entries(PERIODS).map(([value, text]) => (
          <a key={value} href={`?days=${value}`} className={value === days ? "font-semibold text-brand-dark" : "text-muted"}>{text}</a>
        ))}
      </nav>
      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>Person</th><th>Calls</th><th>Emails</th><th>Replies</th><th>Demos</th><th>Open leads</th><th>Closed</th><th>Monthly value won</th></tr></thead>
        <tbody>
          {people.map((m) => {
            const done = activities.filter((a) => a.user_id === m.id && a.created_at >= since);
            const count = (kind: string) => done.filter((a) => a.kind === kind).length;
            const won = deals.filter((d) => d.signed_by === m.id && (d.signed_at ?? "") >= since.slice(0, 10));
            return (
              <tr key={m.id}>
                <td className="font-medium">{m.name}</td>
                <td>{count("call")}</td>
                <td>{count("email")}</td>
                <td>{count("reply")}</td>
                <td>{count("demo")}</td>
                <td>{deals.filter((d) => d.owner_id === m.id && d.stage !== "lost" && !WON.includes(d.stage)).length}</td>
                <td>{won.length}</td>
                <td>{money(won.reduce((sum, d) => sum + Number(d.monthly_value), 0))}</td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}
