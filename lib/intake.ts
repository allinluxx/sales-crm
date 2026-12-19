// What the lead generator is allowed to do: take the next search, report progress and hand over leads.
import type { Store } from "@/lib/store";
import { NEW_COMPANY, isOpen, type LeadRun } from "@/lib/types";

export type FoundLead = {
  company_number: string; name: string; town: string; website: string; phone: string;
  contact: string; role: string; email: string; details: Record<string, string>;
};
export type Report = Partial<Pick<LeadRun, "stage" | "checked" | "message">> & {
  status?: "running" | "done" | "stopped" | "failed";
  leads?: FoundLead[];
};

export async function nextRun(store: Store) {
  const run = (await store.list("lead_runs")).find(isOpen);
  if (!run) return null;
  if (run.status === "queued") await store.update("lead_runs", run.id, { status: "running" });
  return { ...run, status: "running" as const };
}

/** Adds leads not already in the CRM, up to the number asked for. Returns how the run now stands. */
export async function report(store: Store, runId: string, { leads = [], ...changes }: Report) {
  const run = (await store.list("lead_runs")).find((r) => r.id === runId);
  if (!run || !isOpen(run)) return { found: run?.found ?? 0, stop: true };

  let found = run.found;
  if (leads.length) {
    const companies = await store.list("companies");
    const numbers = new Set(companies.map((c) => c.company_number).filter(Boolean));
    const names = new Set(companies.map((c) => c.name.toLowerCase()));
    for (const lead of leads) {
      if (found >= run.wanted) break;
      const name = lead.name.trim();
      if (!name || numbers.has(lead.company_number) || names.has(name.toLowerCase())) continue;
      const company = await store.insert("companies", { ...NEW_COMPANY, name, region: lead.town, website: lead.website, details: lead.details ?? {}, company_number: lead.company_number || null });
      if (lead.contact || lead.email) {
        await store.insert("contacts", { company_id: company.id, name: lead.contact || "General inbox", role: lead.role, email: lead.email, phone: lead.phone });
      }
      await store.insert("deals", { company_id: company.id, stage: "lead", source: "generator", owner_id: null, monthly_value: 0, lost_reason: "" });
      numbers.add(lead.company_number);
      names.add(name.toLowerCase());
      found += 1;
    }
  }
  await store.update("lead_runs", run.id, { ...changes, found });
  return { found, stop: run.stop_requested };
}
