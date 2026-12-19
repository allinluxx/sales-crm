import Link from "next/link";
import { startRun, stopRun } from "@/app/actions";
import { PageTitle } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { session } from "@/lib/store";
import { SEGMENTS, isOpen, label, type LeadRun } from "@/lib/types";
import { day } from "@/lib/utils";
import { Refresh } from "./refresh";

function Current({ run }: { run: LeadRun }) {
  return (
    <section className="card space-y-3" aria-live="polite">
      <Refresh />
      <p className="text-3xl font-bold tabular-nums">{run.found} of {run.wanted}</p>
      <div role="progressbar" aria-label="Leads found" aria-valuenow={run.found} aria-valuemin={0} aria-valuemax={run.wanted} className="h-2 rounded-full bg-line">
        <div className="h-2 rounded-full bg-brand transition-all" style={{ width: `${(run.found / run.wanted) * 100}%` }} />
      </div>
      <p className="text-sm">
        {run.status === "queued" ? "Waiting for the lead generator to pick this up." : run.stop_requested ? "Stopping after this step." : run.stage || "Starting."}
      </p>
      <p className="text-xs text-muted">{run.checked} of up to {run.max_checked} companies checked</p>
      <form action={stopRun}>
        <input type="hidden" name="run" value={run.id} />
        <Button size="sm" variant="secondary">Stop</Button>
      </form>
    </section>
  );
}

export default async function Generate() {
  const { store } = await session();
  const [runs, team] = await Promise.all([store.list("lead_runs"), store.list("team")]);
  const open = runs.find(isOpen);
  const past = runs.filter((r) => !isOpen(r)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20);

  return (
    <>
      <PageTitle title="Find leads" sub="Ask for a number of leads. New ones land in Leads as they are found." />
      {open ? (
        <Current run={open} />
      ) : (
        <form action={startRun} className="card grid gap-3 text-sm sm:grid-cols-3">
          <label className="space-y-1">How many leads<input name="wanted" type="number" min="1" max="200" defaultValue="20" className="field w-full" /></label>
          <label className="space-y-1">Stop after checking<input name="max_checked" type="number" min="1" max="1000" defaultValue="100" className="field w-full" /></label>
          <label className="space-y-1">Looking for
            <select name="segment" className="field w-full">
              {Object.entries(SEGMENTS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
          <p className="text-muted sm:col-span-3">Each company checked uses paid search, AI and email checking services. The second number limits that spend.</p>
          <div><Button>Start</Button></div>
        </form>
      )}
      <p className="text-sm"><Link href="/leads" className="font-medium text-brand-dark">Open Leads</Link></p>
      <h2 className="heading">Past searches</h2>
      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>Date</th><th>By</th><th>For</th><th>Found</th><th>Checked</th><th>Result</th></tr></thead>
        <tbody>
          {past.map((r) => (
            <tr key={r.id}>
              <td>{day(r.created_at)}</td>
              <td>{team.find((m) => m.id === r.requested_by)?.name}</td>
              <td>{SEGMENTS[r.segment]}</td>
              <td>{r.found} of {r.wanted}</td>
              <td>{r.checked}</td>
              <td><Badge variant={r.status === "failed" ? "red" : "slate"}>{label(r.status)}</Badge> {r.message}</td>
            </tr>
          ))}
          {past.length === 0 && <tr><td colSpan={6} className="text-muted">No searches yet.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
