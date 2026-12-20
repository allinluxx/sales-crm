// Runs supabase/schema.sql in an in-memory Postgres and checks who can do what.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const MEMBER = "00000000-0000-0000-0000-000000000001";
const STRANGER = "00000000-0000-0000-0000-000000000002";

async function main() {
  const db = new PGlite();
  // Stand-ins for what Supabase provides.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
  `);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await db.exec(`
    insert into auth.users values ('${MEMBER}'), ('${STRANGER}');
    insert into team (id, name, role) values ('${MEMBER}', 'Test', 'owner');
    insert into companies (name) values ('Made-up Agency');
  `);

  const as = async (role: string, uid: string) => {
    await db.exec(`reset role; set test.uid = '${uid}'; set role ${role};`);
  };
  const count = async () => (await db.query("select * from companies")).rows.length;

  await as("authenticated", MEMBER);
  assert.equal(await count(), 1, "a member can read");
  await db.exec("insert into companies (name) values ('Another')");
  await assert.rejects(db.exec("delete from companies"), /permission denied/);
  await assert.rejects(db.exec(`insert into team (id, name) values ('${STRANGER}', 'x')`), /permission denied/);
  await assert.rejects(
    db.exec("insert into deals (company_id, stage) select id, 'lost' from companies limit 1"),
    /lost_needs_reason/,
  );

  await assert.rejects(
    db.exec(`insert into activities (company_id, user_id, kind) select id, '${STRANGER}', 'call' from companies limit 1`),
    /row-level security/,
    "nobody can log work as someone else",
  );

  await assert.rejects(db.exec("select * from email_accounts"), /permission denied/, "Gmail sign-ins stay server side");
  await assert.rejects(db.exec("select * from calendar_accounts"), /permission denied/, "Calendar sign-ins stay server side");

  const aim = "insert into targets (metric, amount, due) values ('mrr', 1000, '2027-01-01')";
  await db.exec(aim); // the owner can
  const rule = "insert into chase_settings (id, remind_after, chase_after, reminder_subject, reminder_body, chase_subject, chase_body) values ('main', 3, 10, 'a', 'b', 'c', 'd')";
  await db.exec(rule);
  await db.exec("update chase_settings set auto = true"); // the owner can change it
  await db.exec("insert into costs (what, amount, spent_on) values ('Hosting', 40, '2026-12-01')"); // the owner can
  await db.exec(`reset role; insert into auth.users values ('00000000-0000-0000-0000-000000000003'); insert into team (id, name, role) values ('00000000-0000-0000-0000-000000000003', 'Second', 'member');`);
  await as("authenticated", "00000000-0000-0000-0000-000000000003");
  await assert.rejects(db.exec(aim), /row-level security/, "only the owner sets targets");
  assert.equal((await db.query("update chase_settings set auto = false returning id")).rows.length, 0, "a member cannot change the chasing rules");
  assert.equal((await db.query("select id from costs")).rows.length, 0, "a member cannot see what the business spends");
  await assert.rejects(db.exec("insert into costs (what, amount, spent_on) values ('Sneaky', 1, '2026-12-01')"), /row-level security/, "a member cannot add costs");
  assert.equal((await db.query("update costs set removed = true returning id")).rows.length, 0, "a member cannot change costs");
  await db.exec("insert into decisions (text, user_id) values ('One licence per company', '00000000-0000-0000-0000-000000000003')"); // the team shares these
  await db.exec("insert into change_requests (company_id, title) select id, 'Booking restrictions' from companies limit 1");
  await db.exec("insert into agreements (company_id, status) select id, 'signed' from companies limit 1");
  await db.exec("insert into waiting (company_id, side, what) select id, 'them', 'The list' from companies limit 1");
  await db.exec("insert into support_items (company_id, title) select id, 'A bug' from companies limit 1");

  const bill = "insert into invoices (company_id, month, amount, due) select id, '2026-12', 100, '2026-12-31' from companies order by name limit 1";
  await db.exec(bill);
  await assert.rejects(db.exec(bill), /duplicate key/, "one invoice per client per month");

  await as("authenticated", STRANGER);
  assert.equal(await count(), 0, "a signed-in stranger sees nothing");
  await assert.rejects(db.exec("insert into companies (name) values ('Sneaky')"), /row-level security/);

  await as("anon", "");
  await assert.rejects(count(), /permission denied/);

  console.log("Access rules: all checks passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
