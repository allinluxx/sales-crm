-- Sales CRM. Run once in the SQL editor of its own Supabase project (use a project of its own).
-- Then add yourselves (Authentication > Users > Add user), and:
--   insert into public.team (id, name, role)
--   select id, 'Alex', 'owner' from auth.users where email = 'YOUR EMAIL';
-- and the same for Sam with role 'member'. Turn public sign-ups off.

create table public.team (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null default 'member' check (role in ('owner', 'member'))
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  region text not null default '',
  plan text check (plan in ('compliance', 'agency', 'master_vendor')),
  monthly_fee numeric not null default 0 check (monthly_fee >= 0),
  client_since date,
  go_live date,
  data_status text not null default 'not_started' check (data_status in ('not_started', 'export_requested', 'received', 'imported', 'checked')),
  scope text not null default '',
  blockers text not null default '',
  current_system text not null default '',
  contract_end date,
  logins_link text not null default '', -- a link to the password manager, never a password
  do_not_contact boolean not null default false,
  company_number text unique,
  website text not null default '',
  details jsonb not null default '{}', -- everything the lead generator knows, label to value
  created_at timestamptz not null default now()
);
create unique index companies_name_key on public.companies (lower(name));

-- One row per "find me N leads" request. The worker (worker/leads_worker.py) carries them out.
create table public.lead_runs (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.team (id),
  wanted integer not null check (wanted between 1 and 200),
  max_checked integer not null check (max_checked between 1 and 1000),
  segment text not null check (segment in ('agency', 'msp', 'trust')),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'stopped', 'failed')),
  stage text not null default '',
  checked integer not null default 0,
  found integer not null default 0,
  message text not null default '',
  stop_requested boolean not null default false,
  created_at timestamptz not null default now()
);
-- The generator keeps its state in one file, so only one run can be open.
create unique index lead_runs_one_open on public.lead_runs ((true)) where status in ('queued', 'running');

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  role text not null default '',
  email text not null default '',
  phone text not null default '',
  cares text not null default '', -- what matters to this person
  decides boolean not null default false,
  signs boolean not null default false,
  also_called text not null default '', -- other spellings, such as Alex, Alexa and Lex
  created_at timestamptz not null default now()
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  stage text not null default 'lead' check (stage in
    ('lead', 'contacted', 'replied', 'demo_booked', 'proposal_sent', 'signed', 'onboarding', 'live', 'lost')),
  source text not null default 'manual' check (source in ('generator', 'ad', 'booking_link', 'referral', 'manual')),
  owner_id uuid references public.team (id),
  monthly_value numeric not null default 0 check (monthly_value >= 0),
  lost_reason text not null default '',
  signed_by uuid references public.team (id),
  signed_at date,
  created_at timestamptz not null default now(),
  constraint lost_needs_reason check (stage <> 'lost' or lost_reason <> '')
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id uuid not null references public.team (id),
  kind text not null check (kind in ('email', 'reply', 'call', 'demo', 'meeting', 'note', 'decision', 'check_in', 'complaint', 'praise')),
  note text not null default '',
  link text not null default '', -- for example the recording of a call
  external_id text unique, -- an email's Message-ID, so it is only listed once
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies (id) on delete cascade,
  owner_id uuid not null references public.team (id),
  title text not null,
  due date not null,
  done boolean not null default false,
  urgency text not null default 'normal' check (urgency in ('urgent', 'high', 'normal', 'low')),
  created_at timestamptz not null default now()
);

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null check (title <> ''),
  raised_by text not null default '',
  from_meeting text not null default '',
  status text not null default 'raised' check (status in ('raised', 'agreed', 'building', 'shipped', 'parked', 'declined')),
  extra boolean not null default false, -- true when it is not in the agreement
  link text not null default '',
  created_at timestamptz not null default now()
);

create table public.agreements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  version text not null default '1',
  status text not null default 'drafted' check (status in ('drafted', 'sent', 'signed')),
  licence_fee numeric not null default 0 check (licence_fee >= 0),
  covers text not null default '',
  extra_company_price numeric not null default 0 check (extra_company_price >= 0),
  build_fee numeric not null default 0 check (build_fee >= 0),
  monthly_fee numeric not null default 0 check (monthly_fee >= 0),
  signatory text not null default '',
  renewal date,
  created_at timestamptz not null default now()
);

create table public.waiting (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  side text not null check (side in ('them', 'us')),
  what text not null check (what <> ''),
  chase_on date,
  task_id uuid references public.tasks (id),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.support_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null check (title <> ''),
  kind text not null default 'bug' check (kind in ('bug', 'request')),
  sentry_link text not null default '',
  scope text not null default 'fix' check (scope in ('fix', 'new_scope')),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  decided_on date not null default current_date,
  text text not null check (text <> ''),
  user_id uuid not null references public.team (id),
  created_at timestamptz not null default now()
);

-- Only people listed in team can read or write. Nobody can delete from the app.
create function public.is_member() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.team where id = auth.uid()) $$;

do $$
declare t text;
begin
  foreach t in array array['team', 'companies', 'contacts', 'deals', 'activities', 'tasks', 'lead_runs', 'change_requests', 'agreements', 'waiting', 'support_items', 'decisions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy read_members on public.%I for select to authenticated using (public.is_member())', t);
    if t <> 'team' then
      execute format('grant insert, update on public.%I to authenticated', t);
      execute format('create policy add_members on public.%I for insert to authenticated with check (public.is_member())', t);
      execute format('create policy edit_members on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    end if;
  end loop;
end $$;

-- What the business spends. Only the owner can see or change any of it.
create table public.costs (
  id uuid primary key default gen_random_uuid(),
  what text not null check (what <> ''),
  amount numeric not null check (amount >= 0),
  spent_on date not null,
  monthly boolean not null default false,
  kind text not null default 'running' check (kind in ('build', 'running')),
  company_id uuid references public.companies (id),
  removed boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.costs enable row level security;
revoke all on public.costs from anon, authenticated;
grant select, insert, update on public.costs to authenticated;
create policy read_owner on public.costs for select to authenticated
  using (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));
create policy add_owner on public.costs for insert to authenticated
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));
create policy edit_owner on public.costs for update to authenticated
  using (exists (select 1 from public.team where id = auth.uid() and role = 'owner'))
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));

-- Revenue targets: the team can see them, only the owner can set them.
create table public.targets (
  id uuid primary key default gen_random_uuid(),
  metric text not null check (metric in ('mrr', 'arr', 'clients')),
  amount numeric not null check (amount > 0),
  due date not null,
  removed boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.targets enable row level security;
revoke all on public.targets from anon, authenticated;
grant select, insert, update on public.targets to authenticated;
create policy read_members on public.targets for select to authenticated using (public.is_member());
create policy add_owner on public.targets for insert to authenticated
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));
create policy edit_owner on public.targets for update to authenticated
  using (exists (select 1 from public.team where id = auth.uid() and role = 'owner'))
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));

-- What has been billed and paid. Removed ones are hidden, not deleted.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount numeric not null check (amount > 0),
  due date not null,
  paid_on date,
  reminded_on date,
  chased_on date,
  removed boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index invoices_once on public.invoices (company_id, month) where not removed;
alter table public.invoices enable row level security;
revoke all on public.invoices from anon, authenticated;
grant select, insert, update on public.invoices to authenticated;
create policy read_members on public.invoices for select to authenticated using (public.is_member());
create policy add_members on public.invoices for insert to authenticated with check (public.is_member());
create policy edit_members on public.invoices for update to authenticated using (public.is_member()) with check (public.is_member());

-- How late payments are chased. One row; everyone can read it, only the owner can change it.
create table public.chase_settings (
  id text primary key check (id = 'main'),
  auto boolean not null default false,
  remind_after integer not null check (remind_after between 1 and 60),
  chase_after integer not null check (chase_after between 1 and 90),
  reminder_subject text not null,
  reminder_body text not null,
  chase_subject text not null,
  chase_body text not null
);
alter table public.chase_settings enable row level security;
revoke all on public.chase_settings from anon, authenticated;
grant select, insert, update on public.chase_settings to authenticated;
create policy read_members on public.chase_settings for select to authenticated using (public.is_member());
create policy add_owner on public.chase_settings for insert to authenticated
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));
create policy edit_owner on public.chase_settings for update to authenticated
  using (exists (select 1 from public.team where id = auth.uid() and role = 'owner'))
  with check (exists (select 1 from public.team where id = auth.uid() and role = 'owner'));

-- A logged call or email is always recorded against the person who logged it.
create policy own_name on public.activities as restrictive for insert to authenticated
  with check (user_id = auth.uid());
create policy no_rewrite on public.activities as restrictive for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Each person's Gmail sign-in, encrypted. Only the server (service role) can read it: not even signed-in members.
create table public.email_accounts (
  id uuid primary key references public.team (id) on delete cascade,
  email text not null,
  secret text not null,
  created_at timestamptz not null default now()
);
alter table public.email_accounts enable row level security;
revoke all on public.email_accounts from anon, authenticated;

-- Each person's Google Calendar sign-in and Cal.com key, encrypted. Server only, like the one above.
create table public.calendar_accounts (
  id uuid primary key references public.team (id) on delete cascade,
  google_email text not null default '',
  google_secret text not null default '',
  cal_secret text not null default '',
  created_at timestamptz not null default now()
);
alter table public.calendar_accounts enable row level security;
revoke all on public.calendar_accounts from anon, authenticated;
