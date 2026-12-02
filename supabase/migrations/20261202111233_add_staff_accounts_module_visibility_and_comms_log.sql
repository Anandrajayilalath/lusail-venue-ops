/*
# Staff Accounts, Module Visibility, Building→Location Mapping & Communication Log

1. New Tables
- `staff_accounts`: approved staff users managed by Admin.
  - `staff_id` (bigint identity, primary key)
  - `full_name` (text, not null) — staff member's full name
  - `email` (text, not null, unique) — Outlook (@lcsc.qa) or Gmail address
  - `password_pin` (text, not null) — password or PIN used to sign in
  - `team` (text, not null) — Owner team, e.g. Operations, FRT, MFMS / ASFM, Events Delivery, HSE, ICT
  - `role` (text, not null, check 'Admin' / 'Authorized Staff', default 'Authorized Staff')
  - `active` (boolean, not null, default true) — deactivating blocks sign-in without deleting history
  - `created_at` (timestamp)
- `comm_log`: permanent Communication Log for shift / inter-team communications.
  - `log_id` (bigint identity, primary key)
  - `direction` (text, not null, check 'Outgoing' / 'Incoming', default 'Outgoing')
  - `our_staff_name` (text, not null), `our_team` (text, not null)
  - `contacted_name` (text, not null), `contacted_dept` (text, not null)
  - `channel` (text, not null, check Phone Call / WhatsApp / Email / Radio / In-Person / Meeting)
  - `building` (text), `linked_ticket_id` (text) — optional #LIC-… link
  - `tags` (jsonb, not null, default '[]') — array of @mentioned people / teams
  - `summary` (text, not null) — discussion summary
  - `latest_result` (text) — action agreed; updatable without creating duplicates
  - `follow_up_status` (text, not null, check 'Resolved / Closed' / 'Pending Reply' / 'Action Required', default 'Pending Reply')
  - `created_at`, `updated_at` (timestamps)
2. Modified Tables
- `app_settings`: no schema change — module visibility (`module_visibility`) and
  Building→Location mappings (`building_locations`) are stored as new setting keys
  (jsonb values), consistent with existing `master_lists` / `venue_layout` storage.
3. Security
- Enable RLS on both new tables.
- Grant SELECT / INSERT / UPDATE / DELETE to `anon` + `authenticated` (single-tenant
  no-auth app, data intentionally shared) with 4 separate CRUD policies per table
  scoped `TO anon, authenticated`.
- Grant sequence USAGE for the identity columns so inserts work via the Data API.
4. Important Notes
- Existing issues / tasks / procurement tables are untouched.
- The seeded admin account (OP.helpdesk@lcsc.qa) is inserted lazily by the app on
  first load, NOT here, so passwords never live in migration files.
*/

CREATE TABLE IF NOT EXISTS staff_accounts (
  staff_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_pin text NOT NULL,
  team text NOT NULL,
  role text NOT NULL DEFAULT 'Authorized Staff' CHECK (role IN ('Admin', 'Authorized Staff')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comm_log (
  log_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  direction text NOT NULL DEFAULT 'Outgoing' CHECK (direction IN ('Outgoing', 'Incoming')),
  our_staff_name text NOT NULL,
  our_team text NOT NULL,
  contacted_name text NOT NULL,
  contacted_dept text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('Phone Call', 'WhatsApp', 'Email', 'Radio', 'In-Person / Meeting')),
  building text,
  linked_ticket_id text,
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary text NOT NULL,
  latest_result text,
  follow_up_status text NOT NULL DEFAULT 'Pending Reply' CHECK (follow_up_status IN ('Resolved / Closed', 'Pending Reply', 'Action Required')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE staff_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE comm_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON staff_accounts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON comm_log TO anon, authenticated;
GRANT USAGE ON SEQUENCE staff_accounts_staff_id_seq TO anon, authenticated;
GRANT USAGE ON SEQUENCE comm_log_log_id_seq TO anon, authenticated;

DROP POLICY IF EXISTS "staff_select" ON staff_accounts;
CREATE POLICY "staff_select" ON staff_accounts FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert" ON staff_accounts;
CREATE POLICY "staff_insert" ON staff_accounts FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update" ON staff_accounts;
CREATE POLICY "staff_update" ON staff_accounts FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete" ON staff_accounts;
CREATE POLICY "staff_delete" ON staff_accounts FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "comm_select" ON comm_log;
CREATE POLICY "comm_select" ON comm_log FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "comm_insert" ON comm_log;
CREATE POLICY "comm_insert" ON comm_log FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "comm_update" ON comm_log;
CREATE POLICY "comm_update" ON comm_log FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "comm_delete" ON comm_log;
CREATE POLICY "comm_delete" ON comm_log FOR DELETE
TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_staff_email ON staff_accounts (email);
CREATE INDEX IF NOT EXISTS idx_staff_active ON staff_accounts (active);
CREATE INDEX IF NOT EXISTS idx_comm_created ON comm_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comm_ticket ON comm_log (linked_ticket_id);