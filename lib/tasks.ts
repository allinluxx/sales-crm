import type { Task } from "@/lib/types";

export const URGENCY = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" } as const;
export type Urgency = keyof typeof URGENCY;
export const LEVELS = Object.keys(URGENCY) as Urgency[];

/** Most urgent first, then the earliest date. */
export const byUrgency = (a: Task, b: Task) => LEVELS.indexOf(a.urgency) - LEVELS.indexOf(b.urgency) || a.due.localeCompare(b.due);

/** What belongs on today's list: anything due, and anything urgent however far off. */
export const onToday = (t: Task, today: string) => !t.done && (t.due <= today || t.urgency === "urgent");
