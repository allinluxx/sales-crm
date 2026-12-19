import { cookies } from "next/headers";
import { Bell } from "@/components/bell";
import { meetings } from "@/lib/calendars";
import { notifications } from "@/lib/notifications";
import { session } from "@/lib/store";
import { today } from "@/lib/utils";

/** Loaded on its own, so a slow calendar never holds up the page. */
export async function Notifications() {
  const { store, me } = await session();
  const [tasks, deals, companies, activities, invoices, jar, diary] = await Promise.all([
    store.list("tasks"), store.list("deals"), store.list("companies"), store.list("activities"), store.list("invoices"), cookies(),
    // The bell is on every page, so a calendar that cannot be read is logged and the rest still shows.
    meetings(me).catch((error: Error) => (console.error("Bell could not read meetings:", error.message), { meetings: [] })),
  ]);
  const now = today();
  const tomorrow = new Date(Date.parse(now) + 86_400_000).toISOString().slice(0, 10);
  const notes = notifications({ me: me.id, today: now, tomorrow, tasks, deals, companies, activities, invoices, meetings: diary.meetings });
  return <Bell notes={notes} seen={(jar.get("seen_notes")?.value ?? "").split(",")} />;
}
