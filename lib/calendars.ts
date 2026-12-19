// The signed-in person's own calendars. In practice mode, made-up ones stand in until something is connected.
import * as calcom from "@/lib/calcom";
import * as gmail from "@/lib/gmail";
import { serviceStore } from "@/lib/store";
import { isDemo } from "@/lib/supabase";
import type { Member } from "@/lib/types";

export type Meeting = { id: string; date: string; time: string; title: string; source: "cal" | "google"; emails: string[]; link: string };

// Reading the calendar, and adding events to it for invites.
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events";
const DAY = 86_400_000;

const memory = globalThis as unknown as { hours?: calcom.Schedule; meetings?: Meeting[] };
const practiceHours = () =>
  (memory.hours ??= { id: 1, name: "Working hours (made up)", timeZone: "Europe/London", isDefault: true, availability: [{ days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], startTime: "09:00", endTime: "17:00" }] });

/** Only ever the row belonging to the person asking. */
export async function account(me: Member) {
  return (await serviceStore().list("calendar_accounts")).find((a) => a.id === me.id);
}

export async function saveAccount(me: Member, patch: { google_email?: string; google_secret?: string; cal_secret?: string }) {
  const store = serviceStore();
  if (await account(me)) await store.update("calendar_accounts", me.id, patch);
  else await store.insert("calendar_accounts", { id: me.id, google_email: "", google_secret: "", cal_secret: "", ...patch });
}

/** The key is tried before it is kept. */
export async function saveCalKey(me: Member, key: string) {
  await calcom.schedule(key);
  await saveAccount(me, { cal_secret: gmail.seal(key) });
}

async function calKey(me: Member) {
  const sealed = (await account(me))?.cal_secret;
  return sealed ? gmail.open(sealed) : null;
}

/** Weekly hours, or null when there is nothing to show yet. */
export async function hours(me: Member): Promise<{ schedule: calcom.Schedule; practice: boolean } | null> {
  const key = await calKey(me);
  if (key) return { schedule: await calcom.schedule(key), practice: false };
  return isDemo ? { schedule: practiceHours(), practice: true } : null;
}

export async function saveHours(me: Member, id: number, availability: calcom.Range[]) {
  const key = await calKey(me);
  if (key) await calcom.saveSchedule(key, id, availability);
  else if (isDemo) practiceHours().availability = availability;
  else throw new Error("Connect Cal.com first");
}

/** A moment as a London date and time. */
const local = (iso: string) => {
  const at = new Date(iso);
  return {
    date: at.toLocaleDateString("en-CA", { timeZone: "Europe/London" }),
    time: at.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }),
  };
};

type GoogleEvent = { id: string; summary?: string; status: string; hangoutLink?: string; start: { dateTime?: string; date?: string }; attendees?: { email: string }[] };

async function googleEvents(secret: string): Promise<Meeting[]> {
  const headers = await gmail.authorised(secret);
  const found: Meeting[] = [];
  const query = new URLSearchParams({ timeMin: new Date(Date.now() - 60 * DAY).toISOString(), timeMax: new Date(Date.now() + 180 * DAY).toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" });
  for (;;) {
    const page = await gmail.google<{ items?: GoogleEvent[]; nextPageToken?: string }>(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${query}`, { headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
    for (const e of page.items ?? []) {
      if (e.status === "cancelled") continue;
      const when = e.start.dateTime ? local(e.start.dateTime) : { date: e.start.date!, time: "" };
      found.push({ id: e.id, ...when, title: e.summary ?? "Busy", source: "google", link: e.hangoutLink ?? "", emails: (e.attendees ?? []).map((a) => a.email.toLowerCase()) });
    }
    if (!page.nextPageToken) return found;
    query.set("pageToken", page.nextPageToken);
  }
}

async function calMeetings(key: string): Promise<Meeting[]> {
  return (await calcom.bookings(key)).map((b) => ({ id: b.uid, ...local(b.start), title: b.title, source: "cal", link: [b.meetingUrl, b.location].find((l) => l?.startsWith("https://")) ?? "", emails: b.attendees.map((a) => a.email.toLowerCase()) }));
}

function practiceMeetings(): Meeting[] {
  return (memory.meetings ??= madeUp());
}

function madeUp(): Meeting[] {
  const at = (days: number, time: string) => ({ date: local(new Date(Date.now() + days * DAY).toISOString()).date, time });
  return [
    { id: "m1", ...at(1, "10:00"), title: "Demo booking (made up)", source: "cal", emails: ["sample@example.com"], link: "" },
    { id: "m2", ...at(4, "14:30"), title: "Team catch up (made up)", source: "google", emails: [], link: "" },
  ];
}

/** Bookings and events together. One failing is reported and does not hide the other. */
export async function meetings(me: Member): Promise<{ meetings: Meeting[]; problems: string[] }> {
  const saved = await account(me);
  if (!saved?.cal_secret && !saved?.google_secret) return { meetings: isDemo ? practiceMeetings() : [], problems: [] };
  const problems: string[] = [];
  const attempt = async (name: string, load: () => Promise<Meeting[]>) => {
    try {
      return await load();
    } catch (error) {
      problems.push(`${name} could not be read. ${(error as Error).message}`);
      return [];
    }
  };
  const [booked, events] = await Promise.all([
    saved.cal_secret ? attempt("Cal.com", () => calMeetings(gmail.open(saved.cal_secret))) : [],
    saved.google_secret ? attempt("Google Calendar", () => googleEvents(saved.google_secret)) : [],
  ]);
  // Cal.com writes its bookings into Google Calendar too, so show each of those once, keeping whichever has the link.
  const twin = (a: Meeting, b: Meeting) => Boolean(a.time) && a.date === b.date && a.time === b.time && a.emails.some((e) => b.emails.includes(e));
  return { meetings: [...booked.map((b) => ({ ...b, link: b.link || (events.find((e) => twin(e, b))?.link ?? "") })), ...events.filter((e) => !booked.some((b) => twin(e, b)))], problems };
}

/** Finishes "Connect Google Calendar". The main calendar is named after the address. */
export async function connectGoogle(me: Member, code: string, redirect: string) {
  const { access_token, refresh_token } = await gmail.token({ code, redirect_uri: redirect, grant_type: "authorization_code" });
  if (!refresh_token) throw new Error("Google did not give a lasting sign-in. Try connecting again.");
  const calendar = await gmail.google<{ summary: string }>("https://www.googleapis.com/calendar/v3/calendars/primary", { headers: { authorization: `Bearer ${access_token}` } });
  await saveAccount(me, { google_email: calendar.summary, google_secret: gmail.seal(refresh_token) });
}

export type Invite = { id: string; title: string; date: string; start: string; end: string; guests: string[]; meet: boolean; message: string };

/** Adds the event, and Google emails any guests. In practice mode nothing leaves the CRM. */
export async function invite(me: Member, { id, title, date, start, end, guests, meet, message }: Invite): Promise<{ link: string; practice: boolean }> {
  const secret = (await account(me))?.google_secret;
  if (!secret) {
    if (!isDemo) throw new Error("Connect Google Calendar in Settings first");
    const made = practiceMeetings();
    if (!made.some((m) => m.id === id)) made.push({ id, date, time: start, title, source: "google", emails: guests, link: "" });
    return { link: "", practice: true };
  }
  const headers = { ...(await gmail.authorised(secret)), "content-type": "application/json" };
  const at = (time: string) => ({ dateTime: `${date}T${time}:00`, timeZone: "Europe/London" });
  const event = {
    id,
    summary: title,
    description: message,
    start: at(start),
    end: at(end),
    attendees: guests.map((email) => ({ email })),
    ...(meet && { conferenceData: { createRequest: { requestId: id, conferenceSolutionKey: { type: "hangoutsMeet" } } } }),
  };
  const made = await gmail.google<{ hangoutLink?: string }>("https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all", { method: "POST", headers, body: JSON.stringify(event), signal: AbortSignal.timeout(15000) });
  return { link: made.hangoutLink ?? "", practice: false };
}
