# Simple CRM

A small CRM for a two-person team: a board of deals, leads, client records, invoices and late-payment chasing, revenue targets, and calendar meetings.

Runs on made-up practice data with no setup. Nothing is sent anywhere in practice mode.

    npm install
    npm run dev

Open http://localhost:3100. Tests: `npm test`.

Real use needs your own Supabase project (`supabase/schema.sql`, row-level security on every table) and the keys listed in `.env.example`.
