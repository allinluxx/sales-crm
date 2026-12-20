"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { invite, saveCalKey, saveHours } from "@/lib/calendars";
import { DAYS, type Range } from "@/lib/calcom";
import { CHECKLIST } from "@/lib/client-journey";
import * as chase from "@/lib/chase";
import { LEVELS } from "@/lib/tasks";
import { live, unbilled } from "@/lib/invoices";
import { payingClients } from "@/lib/revenue";
import { fileMail, isAddress } from "@/lib/mail";
import { mailbox } from "@/lib/mailbox";
import { serviceStore, session } from "@/lib/store";
import { createClient } from "@/lib/supabase";
import { AGREEMENT_STATUSES, CHANGE_STATUSES, DATA_STATUSES, KINDS, METRICS, NEW_COMPANY, PLANS, SEGMENTS, SOURCES, STAGES, WON, isOpen, label, type Deal } from "@/lib/types";
import { day, today } from "@/lib/utils";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
function choice<T extends string>(form: FormData, name: string, allowed: readonly T[]): T {
  const value = text(form, name) as T;
  if (!allowed.includes(value)) throw new Error(`Unknown ${name}`);
  return value;
}
/** A web address or nothing, so a password never gets pasted into a link box. */
function link(form: FormData, name: string, back: string) {
  const value = text(form, name);
  if (value && !/^https:\/\/\S+$/.test(value)) fail(back, "That needs to be a link starting with https://");
  return value;
}
function amount(form: FormData, name: string) {
  const value = Number(text(form, name) || 0);
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a number`);
  return value;
}
/** Problems the person can fix are shown on the page they came from. */
function fail(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}
const refresh = () => revalidatePath("/", "layout");
/** Returning to the plain address clears any earlier problem message. */
function done(path: string, said?: string): never {
  refresh();
  redirect(said ? `${path}${path.includes("?") ? "&" : "?"}done=${encodeURIComponent(said)}` : path);
}

async function findDeal(id: string) {
  const { store, me } = await session();
  const deal = (await store.list("deals")).find((d) => d.id === id);
  if (!deal) throw new Error("That deal no longer exists");
  return { store, me, deal };
}

export async function signIn(form: FormData) {
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({ email: text(form, "email"), password: text(form, "password") });
  if (error) fail("/login", "Email or password is wrong");
  redirect("/");
}

export async function signOut() {
  const db = await createClient();
  await db.auth.signOut();
  redirect("/login");
}

export async function addLead(form: FormData) {
  const { store } = await session();
  const name = text(form, "company");
  if (!name) fail("/leads", "Add a company name");
  const existing = (await store.list("companies")).find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (existing) fail("/leads", `${existing.name} is already in the CRM`);
  const source = choice(form, "source", SOURCES);
  const value = amount(form, "value");
  const company = await store.insert("companies", { ...NEW_COMPANY, name, region: text(form, "region") });
  const contact = text(form, "contact");
  if (contact) await store.insert("contacts", { company_id: company.id, name: contact, role: text(form, "role"), email: text(form, "email"), phone: text(form, "phone") });
  await store.insert("deals", { company_id: company.id, stage: "lead", source, owner_id: null, monthly_value: value, lost_reason: "" });
  done("/leads", `${name} added`);
}

export async function claim(form: FormData) {
  const { store, me, deal } = await findDeal(text(form, "deal"));
  if (deal.owner_id) throw new Error("Someone has already claimed this");
  await store.update("deals", deal.id, { owner_id: me.id });
  refresh();
}

type Session = Awaited<ReturnType<typeof session>>;

/** Moves a deal, records it on the timeline, and credits a first win. */
async function applyStage({ store, me }: Session, deal: Deal, stage: Deal["stage"], reason: string) {
  const patch: Partial<Deal> = { stage, lost_reason: stage === "lost" ? reason : "", owner_id: deal.owner_id ?? me.id };
  // Credit goes to whoever owns the deal when it is first won, and stays with them.
  if (WON.includes(stage) && !deal.signed_by) Object.assign(patch, { signed_by: patch.owner_id, signed_at: today() });
  if (!WON.includes(stage)) Object.assign(patch, { signed_by: null, signed_at: null });
  await store.update("deals", deal.id, patch);
  if (stage !== deal.stage) {
    await store.insert("activities", { company_id: deal.company_id, user_id: me.id, kind: "decision", note: `Moved to ${label(stage)}${patch.lost_reason ? `: ${patch.lost_reason}` : ""}` });
  }
  const company = (await store.list("companies")).find((c) => c.id === deal.company_id);
  if (WON.includes(stage) && company && !company.client_since) {
    await store.update("companies", company.id, { client_since: today(), monthly_fee: deal.monthly_value });
  }
}

/** Only someone on the team, or nobody. */
async function ownerFrom(form: FormData, { store }: Session) {
  const id = text(form, "owner");
  if (!id) return null;
  if (!(await store.list("team")).some((m) => m.id === id)) throw new Error("Unknown owner");
  return id;
}

export async function moveDeal(form: FormData) {
  const { deal, ...who } = await findDeal(text(form, "deal"));
  const stage = choice(form, "stage", STAGES);
  const reason = text(form, "reason");
  const back = `/companies/${deal.company_id}`;
  if (stage === "lost" && !reason) fail(back, "Say why it was lost");
  await applyStage(who, deal, stage, reason);
  // The board stays where it is; the company page asks to be reloaded without any old message.
  if (form.has("reload")) done(back, `Stage saved: ${label(stage)}`);
  refresh();
}

export async function setOwner(form: FormData) {
  const { deal, ...who } = await findDeal(text(form, "deal"));
  await who.store.update("deals", deal.id, { owner_id: await ownerFrom(form, who) });
  refresh();
}

/** Changes the stage or the owner of every picked deal. */
export async function bulkDeals(form: FormData) {
  const who = await session();
  const ids = new Set(form.getAll("deal").map(String));
  const deals = (await who.store.list("deals")).filter((d) => ids.has(d.id));
  const reason = text(form, "reason");
  if (form.has("stage")) {
    const stage = choice(form, "stage", STAGES);
    if (stage === "lost" && !reason) throw new Error("Say why they were lost");
    for (const deal of deals.filter((d) => d.stage !== stage)) await applyStage(who, deal, stage, reason);
  } else {
    const owner_id = await ownerFrom(form, who);
    for (const deal of deals) await who.store.update("deals", deal.id, { owner_id });
  }
  refresh();
}

/** Moves the next step to a new date, or makes one if there is none. */
export async function setNextDate(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const due = text(form, "due");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) throw new Error("Pick a date");
  const next = (await store.list("tasks")).filter((t) => t.company_id === company_id && !t.done).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (next) await store.update("tasks", next.id, { due });
  else {
    const deal = (await store.list("deals")).find((d) => d.company_id === company_id);
    await store.insert("tasks", { title: "Follow up", company_id, owner_id: deal?.owner_id ?? me.id, due, done: false, urgency: "normal" });
  }
  refresh();
}

/** What the deal is worth a month. For a client it is also what MRR and invoices use. */
export async function setValue(form: FormData) {
  const { store, deal } = await findDeal(text(form, "deal"));
  const value = amount(form, "value");
  await store.update("deals", deal.id, { monthly_value: value });
  const company = (await store.list("companies")).find((c) => c.id === deal.company_id);
  if (company?.client_since && WON.includes(deal.stage)) await store.update("companies", company.id, { monthly_fee: value });
  refresh();
}

export async function logActivity(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const note = text(form, "note");
  if (!note) fail(`/companies/${company_id}`, "Write what happened");
  const who = text(form, "who");
  const decided = text(form, "decided");
  const link = text(form, "link");
  if (link && !/^https:\/\//.test(link)) fail(`/companies/${company_id}`, "The link has to start with https://");
  const full = [note, who && `Who was there: ${who}`, decided && `Decided: ${decided}`].filter(Boolean).join("\n");
  await store.insert("activities", { company_id, user_id: me.id, kind: choice(form, "kind", KINDS), note: full, link });
  done(`/companies/${company_id}`, "Logged");
}

export async function addContact(form: FormData) {
  const { store } = await session();
  const company_id = text(form, "company");
  const name = text(form, "name");
  if (!name) fail(`/companies/${company_id}`, "Add the contact's name");
  await store.insert("contacts", { company_id, name, role: text(form, "role"), email: text(form, "email"), phone: text(form, "phone"), cares: text(form, "cares"), decides: false, signs: false, also_called: "" });
  done(`/companies/${company_id}`, `${name} added`);
}

export async function saveRoles(form: FormData) {
  const { store } = await session();
  await store.update("contacts", text(form, "contact"), { decides: form.get("decides") === "on", signs: form.get("signs") === "on", also_called: text(form, "also_called") });
  done(`/companies/${text(form, "company")}`, "Saved");
}

export async function saveCares(form: FormData) {
  const { store } = await session();
  await store.update("contacts", text(form, "contact"), { cares: text(form, "cares") });
  done(`/companies/${text(form, "company")}`, "Saved");
}

export async function saveProspect(form: FormData) {
  const { store } = await session();
  const id = text(form, "company");
  await store.update("companies", id, { current_system: text(form, "current_system"), contract_end: text(form, "contract_end") || null });
  done(`/companies/${id}`, "Saved");
}

/** Saves the ticked action points from a call, and notes on the timeline that it was done. */
export async function addCallTasks(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const back = `/companies/${company_id}`;
  const due = text(form, "due");
  const picks = form.getAll("pick").map(String);
  if (!picks.length || !due) fail(back, "Tick at least one line and pick a date");
  const team = await store.list("team");
  const titles = picks.map((i) => text(form, `title-${i}`)).filter(Boolean);
  for (const [n, title] of titles.entries()) {
    const owner = text(form, `owner-${picks[n]}`);
    await store.insert("tasks", { title, due, company_id, owner_id: team.some((m) => m.id === owner) ? owner : me.id, done: false, urgency: "normal" });
  }
  const said = `${titles.length} ${titles.length === 1 ? "task" : "tasks"} added from call notes`;
  await store.insert("activities", { company_id, user_id: me.id, kind: "note", note: `${said}: ${titles.join("; ")}` });
  done(back, said);
}

export async function setDoNotContact(form: FormData) {
  const { store } = await session();
  await store.update("companies", text(form, "company"), { do_not_contact: text(form, "value") === "true" });
  refresh();
}

export async function addTask(form: FormData) {
  const { store, me } = await session();
  const title = text(form, "title");
  const due = text(form, "due");
  const company_id = text(form, "company") || null;
  if (!title || !due) fail(company_id ? `/companies/${company_id}` : "/", "A task needs a title and a date");
  await store.insert("tasks", { title, due, company_id, owner_id: text(form, "owner") || me.id, done: false, urgency: choice(form, "urgency", LEVELS) });
  done(company_id ? `/companies/${company_id}` : "/", "Task added");
}

export async function setUrgency(form: FormData) {
  const { store } = await session();
  await store.update("tasks", text(form, "task"), { urgency: choice(form, "urgency", LEVELS) });
  refresh();
}

export async function toggleTask(form: FormData) {
  const { store } = await session();
  await store.update("tasks", text(form, "task"), { done: text(form, "done") === "true" });
  refresh();
}

export async function startRun(form: FormData) {
  const { store, me } = await session();
  const whole = (name: string, max: number) => {
    const value = Number(text(form, name));
    if (!Number.isInteger(value) || value < 1 || value > max) fail("/generate", `Use a whole number from 1 to ${max}`);
    return value;
  };
  const wanted = whole("wanted", 200);
  const max_checked = whole("max_checked", 1000);
  const segment = choice(form, "segment", Object.keys(SEGMENTS) as (keyof typeof SEGMENTS)[]);
  if ((await store.list("lead_runs")).some(isOpen)) fail("/generate", "A search is already running");
  await store.insert("lead_runs", { requested_by: me.id, wanted, max_checked, segment, status: "queued", stage: "", checked: 0, found: 0, message: "", stop_requested: false });
  done("/generate");
}

export async function stopRun(form: FormData) {
  const { store } = await session();
  const run = (await store.list("lead_runs")).find((r) => r.id === text(form, "run"));
  if (run && isOpen(run)) {
    // A search nobody has picked up yet can end straight away.
    await store.update("lead_runs", run.id, run.status === "queued" ? { status: "stopped" } : { stop_requested: true });
  }
  done("/generate");
}

export async function saveClient(form: FormData) {
  const { store } = await session();
  const id = text(form, "company");
  await store.update("companies", id, {
    plan: text(form, "plan") ? choice(form, "plan", PLANS) : null,
    monthly_fee: amount(form, "fee"),
    client_since: text(form, "client_since") || null,
    go_live: text(form, "go_live") || null,
    data_status: choice(form, "data_status", DATA_STATUSES),
    scope: text(form, "scope"),
    blockers: text(form, "blockers"),
    logins_link: link(form, "logins_link", `/companies/${id}`),
  });
  done(`/companies/${id}`, "Saved");
}

export async function addChecklist(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const company = (await store.list("companies")).find((c) => c.id === company_id);
  if (!company) throw new Error("That company no longer exists");
  // Without a go-live date the steps are a month out, so they do not all land on Today at once.
  const due = company.go_live ?? new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const have = new Set((await store.list("tasks")).filter((t) => t.company_id === company_id).map((t) => t.title));
  for (const title of CHECKLIST.filter((step) => !have.has(step))) {
    await store.insert("tasks", { title, company_id, owner_id: me.id, due, done: false, urgency: "normal" });
  }
  done(`/companies/${company_id}`, "Onboarding checklist added");
}

/** Records the check-in and puts the next one in the diary. */
export async function checkIn(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const note = text(form, "note");
  if (!note) fail(`/companies/${company_id}`, "Write how the check-in went");
  const company = (await store.list("companies")).find((c) => c.id === company_id);
  if (!company) throw new Error("That company no longer exists");
  await store.insert("activities", { company_id, user_id: me.id, kind: "check_in", note });
  const next = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  await store.insert("tasks", { title: `Check in with ${company.name}`, company_id, owner_id: me.id, due: next, done: false, urgency: "normal" });
  done(`/companies/${company_id}`, "Check-in logged. Next one is in 30 days.");
}

async function myMailbox(back: string) {
  const { store, me } = await session();
  const box = await mailbox(me);
  if (!box) fail("/settings", "Connect your Gmail first");
  return { store, me, box, back };
}

export async function sendEmail(form: FormData) {
  const company_id = text(form, "company");
  const { store, me, box, back } = await myMailbox(`/companies/${company_id}`);
  const company = (await store.list("companies")).find((c) => c.id === company_id);
  // The address comes from the saved contact, never from the form.
  const contact = (await store.list("contacts")).find((c) => c.id === text(form, "contact") && c.company_id === company_id);
  if (!company || !contact || !isAddress(contact.email)) fail(back, "That contact has no usable email address");
  if (company.do_not_contact) fail(back, "Do not contact this company");
  const subject = text(form, "subject");
  const body = text(form, "body");
  if (!subject || !body) fail(back, "An email needs a subject and a message");
  let sent;
  try {
    sent = await box.send(contact.email, subject, body);
  } catch (error) {
    fail(back, `Not sent. ${(error as Error).message}`);
  }
  await fileMail(store, me, box.email, [sent]);
  done(back, `Email sent to ${contact.email}`);
}

/** Fetches mail for one company's contacts, or for everyone's if no company is given. */
export async function checkEmail(form: FormData) {
  const company_id = text(form, "company");
  const { store, me, box, back } = await myMailbox(company_id ? `/companies/${company_id}` : "/email");
  const addresses = (await store.list("contacts"))
    .filter((c) => !company_id || c.company_id === company_id)
    .map((c) => c.email.toLowerCase())
    .filter(isAddress);
  let mails;
  try {
    mails = await box.search([...new Set(addresses)]);
  } catch (error) {
    fail(back, (error as Error).message);
  }
  const added = await fileMail(store, me, box.email, mails);
  done(back, `${added} new ${added === 1 ? "email" : "emails"} filed on company pages`);
}

export async function connectCal(form: FormData) {
  const { me } = await session();
  const key = text(form, "key");
  if (!key.startsWith("cal_")) fail("/settings", "A Cal.com API key starts with cal_");
  try {
    await saveCalKey(me, key);
  } catch (error) {
    fail("/settings", `Not connected. ${(error as Error).message}`);
  }
  done("/settings", "Cal.com connected");
}

export async function disconnectCalendar(form: FormData) {
  const { me } = await session();
  const which = choice(form, "which", ["cal", "google"] as const);
  const store = serviceStore();
  await store.update("calendar_accounts", me.id, which === "cal" ? { cal_secret: "" } : { google_secret: "", google_email: "" });
  done("/settings", "Disconnected");
}

export async function saveAvailability(form: FormData) {
  const { me } = await session();
  const id = Number(text(form, "schedule"));
  const hours: Range[] = [];
  for (const day of DAYS) {
    const starts = form.getAll(`${day}-start`).map(String);
    const ends = form.getAll(`${day}-end`).map(String);
    for (const [i, startTime] of starts.entries()) {
      const endTime = ends[i] ?? "";
      if (!startTime && !endTime) continue;
      if (!startTime || !endTime || endTime <= startTime) fail("/settings", `Check the times on ${day}: each needs a start and a later end`);
      hours.push({ days: [day], startTime, endTime });
    }
  }
  try {
    await saveHours(me, id, hours);
  } catch (error) {
    fail("/settings", `Not saved. ${(error as Error).message}`);
  }
  done("/settings", "Availability saved");
}

export async function sendInvite(form: FormData) {
  const { store, me } = await session();
  // From a company page, or from the calendar, where no company has been picked.
  const from = text(form, "company");
  const back = from ? `/companies/${from}` : "/companies?view=calendar";
  const guests = [...new Set(text(form, "guests").split(",").map((g) => g.trim().toLowerCase()).filter(Boolean))];
  if (guests.length > 20 || !guests.every(isAddress)) fail(back, "Check the guests: each needs to be an email address, separated by commas");
  const [companies, contacts] = await Promise.all([store.list("companies"), store.list("contacts")]);
  const known = contacts.filter((c) => guests.includes(c.email.toLowerCase()));
  const blocked = companies.find((c) => c.do_not_contact && (c.id === from || known.some((k) => k.company_id === c.id)));
  if (blocked) fail(back, `Do not contact ${blocked.name}`);
  const id = text(form, "token");
  const title = text(form, "title");
  const date = text(form, "date");
  const start = text(form, "start");
  const end = text(form, "end");
  const clock = /^\d{2}:\d{2}$/;
  if (!/^[0-9a-f]{32}$/.test(id) || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !clock.test(start) || !clock.test(end)) fail(back, "A meeting needs a title, date, start and end");
  if (end <= start) fail(back, "The meeting has to end after it starts");
  if (date < today()) fail(back, "Pick a date that has not passed");
  let sent;
  try {
    sent = await invite(me, { id, title, date, start, end, guests, meet: form.get("meet") === "on", message: text(form, "message") });
  } catch (error) {
    fail(back, `Not confirmed, so check your Google Calendar before trying again. ${(error as Error).message}`);
  }
  // Goes in the history of the company it was made from, or the one the first known guest belongs to.
  const company_id = from || known[0]?.company_id;
  if (company_id) {
    const invited = guests.length ? `, guests ${guests.join(", ")}` : "";
    const note = `${sent.practice ? "Practice meeting, nothing sent" : "Meeting booked"}: ${title}, ${day(date)} ${start} to ${end}${invited}${sent.link ? `. ${sent.link}` : ""}`;
    await store.insert("activities", { company_id, user_id: me.id, kind: "meeting", note, external_id: id });
  }
  done(back, sent.practice ? "Practice meeting added to the calendar. Nothing was sent." : guests.length ? "Meeting saved and invites sent" : "Meeting added to your calendar");
}

async function ownerOnly(page = "/revenue") {
  const who = await session();
  if (who.me.role !== "owner") fail(page, "Only the owner can do that");
  return who;
}

export async function addTarget(form: FormData) {
  const { store } = await ownerOnly();
  const metric = choice(form, "metric", Object.keys(METRICS) as (keyof typeof METRICS)[]);
  const value = amount(form, "amount");
  const due = text(form, "due");
  if (!value || !due || due < today()) fail("/revenue", "A target needs an amount above zero and a date that has not passed");
  await store.insert("targets", { metric, amount: value, due, removed: false });
  done("/revenue", "Target added");
}

export async function removeTarget(form: FormData) {
  const { store } = await ownerOnly();
  await store.update("targets", text(form, "target"), { removed: true });
  done("/revenue", "Target removed");
}

export async function addInvoice(form: FormData) {
  const { store } = await session();
  const company_id = text(form, "company");
  const month = text(form, "month");
  const value = amount(form, "amount");
  const due = text(form, "due");
  if (!(await store.list("companies")).some((c) => c.id === company_id) || !/^\d{4}-\d{2}$/.test(month) || !value || !due) fail("/invoices", "An invoice needs a client, month, amount and due date");
  if (live(await store.list("invoices")).some((i) => i.company_id === company_id && i.month === month)) fail("/invoices", "That client already has an invoice for that month");
  await store.insert("invoices", { company_id, month, amount: value, due, paid_on: null, reminded_on: null, chased_on: null, removed: false });
  done("/invoices", "Invoice recorded");
}

/** One for each paying client who has none this month. Pressing twice adds nothing more. */
export async function raiseInvoices() {
  const { store } = await session();
  const [companies, deals, invoices] = await Promise.all([store.list("companies"), store.list("deals"), store.list("invoices")]);
  const month = today().slice(0, 7);
  const due = new Date(Date.parse(today()) + 14 * 86_400_000).toISOString().slice(0, 10);
  const missing = unbilled(payingClients(companies, deals), invoices, month);
  for (const c of missing) await store.insert("invoices", { company_id: c.id, month, amount: Number(c.monthly_fee), due, paid_on: null, reminded_on: null, chased_on: null, removed: false });
  done("/invoices", `${missing.length} recorded`);
}

export async function setPaid(form: FormData) {
  const { store } = await session();
  const paid = text(form, "paid") === "yes";
  await store.update("invoices", text(form, "invoice"), { paid_on: paid ? today() : null });
  done("/invoices", paid ? "Marked as paid" : "Marked as not paid");
}

export async function removeInvoice(form: FormData) {
  const { store } = await session();
  await store.update("invoices", text(form, "invoice"), { removed: true });
  done("/invoices", "Invoice removed");
}

/** One reminder or chase, from the signed-in person's own Gmail. */
export async function chaseInvoice(form: FormData) {
  const { store, me } = await session();
  const invoice = (await store.list("invoices")).find((i) => i.id === text(form, "invoice"));
  if (!invoice) fail("/invoices", "That invoice no longer exists");
  const kind = choice(form, "kind", ["reminder", "chase"] as const);
  let sent;
  try {
    sent = await chase.send(store, me, { invoice, kind }, await chase.settings(store), today());
  } catch (error) {
    fail("/invoices", `Not sent. ${(error as Error).message}`);
  }
  done("/invoices", `${kind === "reminder" ? "Reminder" : "Chase"} sent to ${sent.to}`);
}

export async function saveChase(form: FormData) {
  const { store } = await ownerOnly("/invoices");
  const whole = (name: string, max: number) => {
    const n = Number(text(form, name));
    if (!Number.isInteger(n) || n < 1 || n > max) fail("/invoices", "Days must be whole numbers, such as 3 and 10");
    return n;
  };
  const next = {
    auto: form.get("auto") === "on",
    remind_after: whole("remind_after", 60),
    chase_after: whole("chase_after", 90),
    reminder_subject: text(form, "reminder_subject"), reminder_body: text(form, "reminder_body"),
    chase_subject: text(form, "chase_subject"), chase_body: text(form, "chase_body"),
  };
  if (next.chase_after <= next.remind_after) fail("/invoices", "The chase has to come after the reminder");
  if (!next.reminder_subject || !next.reminder_body || !next.chase_subject || !next.chase_body) fail("/invoices", "Each email needs a subject and a message");
  if ((await store.list("chase_settings")).length) await store.update("chase_settings", "main", next);
  else await store.insert("chase_settings", { id: "main", ...next });
  done("/invoices", next.auto ? "Saved. Late payments will be chased automatically." : "Saved. Nothing is sent automatically.");
}

/** What the daily run would do, done now. */
export async function chaseNow() {
  const { store } = await ownerOnly("/invoices");
  const { sent, problems } = await chase.run(store, today());
  if (problems.length) fail("/invoices", `${sent.length} sent. Not sent: ${problems.join("; ")}`);
  done("/invoices", `${sent.length} sent`);
}

// ---- What clients ask for, what they have agreed, what we are waiting on, support, decisions

export async function addChange(form: FormData) {
  const { store } = await session();
  const company_id = text(form, "company");
  const title = text(form, "title");
  if (!title) fail(`/companies/${company_id}`, "Say what they asked for");
  await store.insert("change_requests", {
    company_id, title, raised_by: text(form, "raised_by"), from_meeting: text(form, "from_meeting"), status: "raised",
    extra: text(form, "extra") === "extra", link: link(form, "link", `/companies/${company_id}`),
  });
  done(`/companies/${company_id}`, "Added");
}

export async function setChangeStatus(form: FormData) {
  const { store } = await session();
  await store.update("change_requests", text(form, "id"), { status: choice(form, "status", CHANGE_STATUSES) });
  refresh();
}

export async function setChangeScope(form: FormData) {
  const { store } = await session();
  await store.update("change_requests", text(form, "id"), { extra: choice(form, "scope", ["agreement", "extra"] as const) === "extra" });
  refresh();
}

export async function addAgreement(form: FormData) {
  const { store } = await session();
  const company_id = text(form, "company");
  await store.insert("agreements", {
    company_id, version: text(form, "version") || "1", status: choice(form, "status", AGREEMENT_STATUSES),
    licence_fee: amount(form, "licence_fee"), covers: text(form, "covers"), extra_company_price: amount(form, "extra_company_price"),
    build_fee: amount(form, "build_fee"), monthly_fee: amount(form, "monthly_fee"), signatory: text(form, "signatory"), renewal: text(form, "renewal") || null,
  });
  done(`/companies/${company_id}`, "Agreement saved");
}

export async function setAgreementStatus(form: FormData) {
  const { store } = await session();
  await store.update("agreements", text(form, "id"), { status: choice(form, "status", AGREEMENT_STATUSES) });
  refresh();
}

export async function addWaiting(form: FormData) {
  const { store, me } = await session();
  const company_id = text(form, "company");
  const what = text(form, "what");
  const chase_on = text(form, "chase_on") || null;
  if (!what) fail(`/companies/${company_id}`, "Say what we are waiting for");
  const side = choice(form, "side", ["them", "us"] as const);
  // A chase date puts a task in the diary, so it shows on Today when it is time.
  const company = (await store.list("companies")).find((c) => c.id === company_id);
  const task = side === "them" && chase_on
    ? await store.insert("tasks", { title: `Chase ${company?.name ?? "them"}: ${what}`, company_id, owner_id: me.id, due: chase_on, done: false, urgency: "normal" })
    : null;
  await store.insert("waiting", { company_id, side, what, chase_on, task_id: task?.id ?? null, done: false });
  done(`/companies/${company_id}`, "Added");
}

export async function resolveWaiting(form: FormData) {
  const { store } = await session();
  const item = (await store.list("waiting")).find((w) => w.id === text(form, "id"));
  if (!item) fail("/", "That item no longer exists");
  await store.update("waiting", item.id, { done: true });
  if (item.task_id) await store.update("tasks", item.task_id, { done: true });
  refresh();
}

export async function addSupport(form: FormData) {
  const { store } = await session();
  const company_id = text(form, "company");
  const title = text(form, "title");
  if (!title) fail(`/companies/${company_id}`, "Say what the problem is");
  await store.insert("support_items", {
    company_id, title, kind: choice(form, "kind", ["bug", "request"] as const), sentry_link: link(form, "sentry_link", `/companies/${company_id}`),
    scope: choice(form, "scope", ["fix", "new_scope"] as const), done: false,
  });
  done(`/companies/${company_id}`, "Added");
}

export async function setSupportScope(form: FormData) {
  const { store } = await session();
  await store.update("support_items", text(form, "id"), { scope: choice(form, "scope", ["fix", "new_scope"] as const) });
  refresh();
}

export async function finishSupport(form: FormData) {
  const { store } = await session();
  await store.update("support_items", text(form, "id"), { done: true });
  refresh();
}

/** New scope is a change request, so it is not lost among the bugs. */
export async function supportToChange(form: FormData) {
  const { store } = await session();
  const item = (await store.list("support_items")).find((i) => i.id === text(form, "id"));
  if (!item) fail("/", "That item no longer exists");
  await store.insert("change_requests", { company_id: item.company_id, title: item.title, raised_by: "Support", from_meeting: "", status: "raised", extra: true, link: item.sentry_link });
  await store.update("support_items", item.id, { done: true });
  done(`/companies/${item.company_id}`, "Moved to changes");
}

export async function addDecision(form: FormData) {
  const { store, me } = await session();
  const line = text(form, "text");
  if (!line) fail("/clients", "Write the decision");
  await store.insert("decisions", { text: line, decided_on: text(form, "decided_on") || today(), user_id: me.id });
  done("/clients", "Decision recorded");
}

// ---- Costs: owner only

export async function addCost(form: FormData) {
  const { store } = await ownerOnly("/costs");
  const what = text(form, "what");
  const value = amount(form, "amount");
  if (!what || !value) fail("/costs", "A cost needs a name and an amount above zero");
  const company = text(form, "company") || null;
  await store.insert("costs", { what, amount: value, spent_on: text(form, "spent_on") || today(), monthly: form.get("monthly") === "on", kind: choice(form, "kind", ["build", "running"] as const), company_id: company, removed: false });
  done("/costs", "Cost added");
}

export async function removeCost(form: FormData) {
  const { store } = await ownerOnly("/costs");
  await store.update("costs", text(form, "id"), { removed: true });
  done("/costs", "Removed");
}
