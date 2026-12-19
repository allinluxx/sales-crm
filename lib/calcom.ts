// The only code that talks to Cal.com (API v2). Each person uses their own API key.
const API = "https://api.cal.com/v2";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Range = { days: string[]; startTime: string; endTime: string };
export type Schedule = { id: number; name: string; timeZone: string; isDefault: boolean; availability: Range[] };
export type Booking = { uid: string; title: string; start: string; status: string; attendees: { email: string }[]; location?: string; meetingUrl?: string };

async function cal<T>(key: string, path: string, version: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { authorization: `Bearer ${key}`, "cal-api-version": version, "content-type": "application/json" },
  });
  if (!response.ok) throw new Error(response.status === 401 ? "Cal.com did not accept that key" : `Cal.com refused the request (${response.status})`);
  return ((await response.json()) as { data: T }).data;
}

/** The schedule marked as default, which is the one new event types use. */
export async function schedule(key: string) {
  const all = await cal<Schedule[]>(key, "/schedules", "2024-06-11");
  const chosen = all.find((s) => s.isDefault) ?? all[0];
  if (!chosen) throw new Error("There is no availability schedule in Cal.com yet. Make one there first.");
  return chosen;
}

/** Only the weekly hours are sent, so one-off date changes made in Cal.com are kept. */
export const saveSchedule = (key: string, id: number, availability: Range[]) =>
  cal<Schedule>(key, `/schedules/${id}`, "2024-06-11", { method: "PATCH", body: JSON.stringify({ availability }) });

export async function bookings(key: string) {
  const lists = await Promise.all(["upcoming", "past"].map((status) => cal<Booking[]>(key, `/bookings?status=${status}&limit=100`, "2026-05-01")));
  return lists.flat().filter((b) => b.status !== "cancelled" && b.status !== "rejected");
}
