// Email handling without Google: the message that would be sent, the stored sign-in and the filing rules.
import { history, progress, revenue } from "../lib/revenue";
import { fill, plan } from "../lib/chase";
import { health } from "../lib/health";
import { unbilled } from "../lib/invoices";
import { notifications } from "../lib/notifications";
import { actionsFromNotes, dealFlag, dealTimeline } from "../lib/client-journey";
import assert from "node:assert/strict";
import { demoStore } from "@/lib/demo";
import { buildMessage, open, seal, type Mail } from "@/lib/gmail";
import { fileMail, isAddress } from "@/lib/mail";

async function main() {
  process.env.TOKEN_KEY = "test-key";
  const sealed = seal("refresh-token");
  assert.notEqual(sealed, seal("refresh-token"), "each sealing is different");
  assert.equal(open(sealed), "refresh-token");
  process.env.TOKEN_KEY = "another-key";
  assert.throws(() => open(sealed), "a different key cannot read it");

  const raw = Buffer.from(buildMessage("a@example.com", "Hello\r\nBcc: thief@example.com", "Body £"), "base64url").toString();
  assert.ok(!/^Bcc:/m.test(raw), "a subject cannot add headers");
  assert.throws(() => buildMessage("a@example.com\r\nBcc: x@example.com", "s", "b"));
  assert.throws(() => buildMessage("a@example.com,x@example.com", "s", "b"));
  assert.ok(!isAddress("a@example.com OR from:boss@example.com"), "cannot widen a Gmail search");

  const store = demoStore();
  const me = (await store.list("team"))[0];
  const company = (await store.list("companies"))[5]; // still at "lead", unclaimed
  await store.insert("contacts", { company_id: company.id, name: "T", role: "", email: "them@example.org", phone: "" });
  const stage = async () => (await store.list("deals")).find((d) => d.company_id === company.id)!;
  const mail = (id: string, from: string, to: string): Mail => ({ id, from, to, subject: "Hi", date: "2026-12-01T10:00:00Z", snippet: "..." });
  const out = mail("<1>", "Me <me@example.com>", "them@example.org");
  const back = mail("<2>", "T <Them@Example.org>", "me@example.com");

  assert.equal(await fileMail(store, me, "me@example.com", [out, mail("<3>", "stranger@example.net", "me@example.com")]), 1, "strangers are not filed");
  assert.equal((await stage()).stage, "contacted");
  assert.equal((await stage()).owner_id, me.id);
  assert.equal(await fileMail(store, me, "me@example.com", [out, back]), 1, "each email is filed once");
  assert.equal((await stage()).stage, "replied");
  console.log("Email: all checks passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

const notes = "### Summary\n- not this\n### Next Steps\n- (Alex Hall) Send logins\n- (Sean) Send the template\n### Other\n- nor this";
assert.deepEqual(actionsFromNotes(notes), [{ who: "Alex Hall", title: "Send logins" }, { who: "Sean", title: "Send the template" }]);
assert.deepEqual(actionsFromNotes("Chat\n* Ring back"), [{ who: "", title: "Ring back" }]);
assert.deepEqual(dealTimeline("2027-03-31").map((s) => s.by), ["2027-01-13", "2027-01-20", "2027-01-27", "2027-02-03", "2027-03-31"]);
const flag = (stage: "replied" | "lead", nextDue: string | null, lastTouch: string | null) => dealFlag({ stage, nextDue, lastTouch }, "2026-12-18")?.text ?? null;
assert.deepEqual(
  [flag("replied", null, null), flag("replied", "2026-12-17", null), flag("replied", "2026-12-20", "2026-12-06T09:00:00Z"), flag("replied", "2026-12-20", "2026-12-17T09:00:00Z"), flag("lead", null, null)],
  ["No next step", "Overdue", "Quiet 12 days", null, null],
);
console.log("Call notes and deal timeline: all checks passed");

const bell = notifications({
  me: "u1", today: "2026-12-18", tomorrow: "2026-12-19", companies: [], activities: [], deals: [], invoices: [],
  tasks: [
    { id: "a", company_id: null, owner_id: "u1", title: "Mine, late", due: "2026-12-17", done: false, created_at: "" },
    { id: "b", company_id: null, owner_id: "u2", title: "Theirs", due: "2026-12-18", done: false, created_at: "" },
    { id: "c", company_id: null, owner_id: "u1", title: "Later", due: "2026-12-30", done: false, created_at: "" },
  ],
  meetings: [{ id: "m", date: "2026-12-19", time: "10:00", title: "Demo", source: "google", emails: [], link: "" }],
});
assert.deepEqual(bell.map((n) => n.title), ["Demo", "Mine, late"], "the bell shows only what is soon and yours");
console.log("Notifications: all checks passed");

const paying = { client_since: "2026-11-10", monthly_fee: 500 };
const now = revenue([{ ...paying, id: "a" }, { ...paying, id: "b", client_since: "2026-12-01" }, { ...paying, id: "gone" }] as never, [{ company_id: "gone", stage: "lost" }] as never);
assert.deepEqual([now.mrr, now.arr, now.clients.length], [1000, 12000, 2], "a client who left is not counted");
assert.deepEqual(history(now.clients, "2026-12-18", 3).map((m) => m.mrr), [0, 500, 1000]);
const goal = progress({ id: "t", metric: "mrr", amount: 3000, due: "2027-04-18", removed: false, created_at: "" }, now, "2026-12-18");
assert.deepEqual([goal.percent, goal.left, goal.clientsNeeded, goal.months], [33, 2000, 4, 4]);
console.log("Revenue: all checks passed");

const client = { id: "a", blockers: "", client_since: "2026-12-01" } as never;
const bill = { id: "i", company_id: "a", month: "2026-11", amount: 500, due: "2026-12-10", paid_on: null, reminded_on: null, chased_on: null, removed: false, created_at: "" };
const said = (kind: string, at: string) => ({ company_id: "a", kind, created_at: at }) as never;
assert.equal(health(client, [], [], "2026-12-18").level, "green");
assert.equal(health(client, [], [bill], "2026-12-18").level, "red", "a late payment is a risk");
assert.equal(health(client, [], [{ ...bill, paid_on: "2026-12-11" }], "2026-12-18").level, "green");
assert.equal(health(client, [said("complaint", "2026-12-15T09:00:00Z")], [], "2026-12-18").level, "red");
assert.equal(health(client, [said("complaint", "2026-12-15T09:00:00Z"), said("call", "2026-12-16T09:00:00Z")], [], "2026-12-18").level, "amber");
assert.equal(health(client, [], [], "2027-02-01").level, "amber", "quiet for over a month");
assert.equal(unbilled([client], [bill], "2026-11").length, 0);
assert.equal(unbilled([client], [{ ...bill, removed: true }], "2026-11").length, 1);
console.log("Invoices and health: all checks passed");

const late = (over: object) => ({ ...bill, due: "2026-12-01", ...over });
const rules = { remind_after: 3, chase_after: 10 };
const kinds = (list: object[], at: string) => plan(list as never, rules, at).map((s) => s.kind);
assert.deepEqual(kinds([late({})], "2026-12-03"), [], "not late enough yet");
assert.deepEqual(kinds([late({})], "2026-12-05"), ["reminder"]);
assert.deepEqual(kinds([late({ reminded_on: "2026-12-05" })], "2026-12-08"), [], "too soon for a chase");
assert.deepEqual(kinds([late({})], "2026-12-20"), ["reminder"], "a reminder always comes before a chase");
assert.deepEqual(kinds([late({ reminded_on: "2026-12-05" })], "2026-12-12"), ["chase"]);
assert.deepEqual(kinds([late({ reminded_on: "2026-12-05", chased_on: "2026-12-12" })], "2026-12-30"), [], "nothing after the chase");
assert.deepEqual(kinds([late({ paid_on: "2026-12-04" }), late({ removed: true })], "2026-12-20"), [], "paid and removed are left alone");
assert.equal(fill("Hi {name}, {x}", { name: "Sam" }), "Hi Sam, {x}");
console.log("Chasing: all checks passed");
