import type { Activity, Stage, Task } from "@/lib/types";

export const CHECKLIST = [
  "Agree the scope", "Set up demo logins", "Get their data export", "Import and check the data",
  "Agree the vetting and registration forms", "Set up their mailbox and domain", "Set up their logins", "Train their team", "Go live", "Check in two weeks after go live",
];

/** The onboarding tasks a company has, in checklist order. */
export const onboardingSteps = (tasks: Task[], companyId: string) =>
  CHECKLIST.flatMap((title) => tasks.find((t) => t.company_id === companyId && t.title === title) ?? []);

const WEEK = 7;
/** Typical lengths: 8 weeks to move a client over, after about 3 weeks of deciding. */
const PLAN = [["Discovery call", 11 * WEEK], ["Demo", 10 * WEEK], ["Scoping call", 9 * WEEK], ["Decision", 8 * WEEK], ["Live", 0]] as const;

/** Works back from the day their current system ends. */
export function dealTimeline(contractEnd: string) {
  const end = Date.parse(`${contractEnd}T00:00:00Z`);
  return PLAN.map(([step, before]) => ({ step, by: new Date(end - before * 86_400_000).toISOString().slice(0, 10) }));
}

/**
 * Picks the action points out of pasted call notes: the lines under a "Next steps" or
 * "Actions" heading, or every bullet if there is no such heading. "(Name) do it" gives the name.
 */
export function actionsFromNotes(notes: string) {
  const lines = notes.split("\n").map((l) => l.trim());
  const heading = lines.findIndex((l) => /^#*\s*(next steps?|actions?( items| points)?)\s*:?$/i.test(l));
  let picked: string[];
  if (heading >= 0) {
    const after = lines.slice(heading + 1);
    const stop = after.findIndex((l) => l.startsWith("#"));
    picked = (stop < 0 ? after : after.slice(0, stop)).filter(Boolean);
  } else {
    picked = lines.filter((l) => /^([-*•]|\d+[.)])\s/.test(l));
  }
  return picked.map((line) => {
    const text = line.replace(/^([-*•]|\d+[.)])\s*/, "");
    const [, who = "", title = text] = text.match(/^\(([^)]+)\)\s*(.*)$/) ?? [];
    return { who, title };
  }).filter((a) => a.title);
}

const QUIET_AFTER = 10; // days without anything logged

/** Why a deal is slipping, or null if it is not. New leads and lost deals are never flagged. */
export function dealFlag(deal: { stage: Stage | null; nextDue: string | null; lastTouch: string | null }, today: string): { tone: "red" | "amber"; text: string } | null {
  if (!deal.stage || deal.stage === "lead" || deal.stage === "lost") return null;
  if (!deal.nextDue) return { tone: "red", text: "No next step" };
  if (deal.nextDue < today) return { tone: "red", text: "Overdue" };
  const quiet = deal.lastTouch ? Math.floor((Date.parse(today) - Date.parse(deal.lastTouch.slice(0, 10))) / 86_400_000) : 0;
  return quiet >= QUIET_AFTER ? { tone: "amber", text: `Quiet ${quiet} days` } : null;
}

/** Each company's earliest open task, and when something was last logged. */
export function nextAndTouch(tasks: Task[], activities: Activity[]) {
  const next = new Map(tasks.filter((t) => !t.done).sort((a, b) => b.due.localeCompare(a.due)).map((t) => [t.company_id, t]));
  const touched = new Map([...activities].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((a) => [a.company_id, a.created_at]));
  return { next, touched };
}
