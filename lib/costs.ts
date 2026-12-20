import { payingClients } from "@/lib/revenue";
import type { Agreement, Company, Cost, Deal } from "@/lib/types";

/** Monthly running costs still in force, and the one-off build costs, kept apart. */
const live = (costs: Cost[]) => costs.filter((c) => !c.removed);
const sum = (costs: Cost[]) => costs.reduce((total, c) => total + Number(c.amount), 0);

/** Whole business: what comes in each month against what goes out each month. */
export function business(companies: Company[], deals: Deal[], costs: Cost[]) {
  const mrr = payingClients(companies, deals).reduce((total, c) => total + Number(c.monthly_fee), 0);
  const monthly = sum(live(costs).filter((c) => c.monthly));
  return { mrr, monthly, profit: mrr - monthly, overhead: sum(live(costs).filter((c) => c.monthly && !c.company_id)) };
}

/** One client: fee in, what it costs to run, and the build fee against what the build cost. */
export function perClient(company: Company, costs: Cost[], agreements: Agreement[]) {
  const mine = live(costs).filter((c) => c.company_id === company.id);
  const monthly = sum(mine.filter((c) => c.monthly));
  const signed = agreements.filter((a) => a.company_id === company.id && a.status === "signed");
  return {
    fee: Number(company.monthly_fee),
    monthly,
    margin: Number(company.monthly_fee) - monthly,
    buildFee: signed.reduce((total, a) => total + Number(a.build_fee), 0),
    buildCost: sum(mine.filter((c) => !c.monthly && c.kind === "build")),
  };
}
