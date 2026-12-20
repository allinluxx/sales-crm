import { setUrgency } from "@/app/actions";
import { AutoSelect } from "@/components/auto-select";
import { LEVELS, URGENCY, type Urgency } from "@/lib/tasks";

/** Change how urgent a task is without opening it. */
export function UrgencySelect({ task, value }: { task: string; value: Urgency }) {
  return <AutoSelect action={setUrgency} fields={{ task }} name="urgency" value={value} label="Urgency" options={LEVELS.map((l) => [l, URGENCY[l]] as const)} />;
}
