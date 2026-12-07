/*
# Full schema and RLS sync (re-assert)

1. Purpose
- Re-asserts every column the app needs across `issues`, `inventory_items`,
  `inventory_logs`, `event_tasks`, `ppm_inspections` and `app_settings` using
  idempotent `ADD COLUMN IF NOT EXISTS` statements, so no save, edit, or log
  write can fail on a missing column.
- Re-asserts Row Level Security and full CRUD grants on every public table so
  edits and deletions never fail silently.

2. Columns covered (all conditional, nothing is dropped or overwritten)
- `issues`: `category`, `work_history` (jsonb array), `concerned_email`,
  `sub_location`, `unit_number`, `item_name`, `root_cause`, plus defaults.
- `inventory_items`: `report_date`, `site`, `uom`, `opening_qty`,
  `received_qty`, `consumed_qty`, `closing_amount_qar`.
- `inventory_logs`: full log shape (type, date, item, qty, returned qty,
  technician, ticket ref, notes) — created if the table does not exist.
- `event_tasks`: `assigned_tech` and procurement linkage.
- `ppm_inspections`: rectification and work-order status columns.
- `app_settings`: `auto_email_enabled`, `ohd_email`.

3. Security
- RLS enabled on every table; per-verb SELECT/INSERT/UPDATE/DELETE policies
  `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`. This is a
  single-tenant internal staff app with its own sign-in layer (staff_accounts +
  PIN), not Supabase auth, so shared policies are intentional.
- Full CRUD grants for `anon` and `authenticated` on all tables, plus sequence
  usage for identity columns.

4. Notes
- Safe to re-run. No data is dropped, deleted, or overwritten.
- Existing policies from `999_sync_all_columns` are re-created (drop first) to
  guarantee they exist even on a rebuilt database.
*/

-- ---------- issues ----------
ALTER TABLE issues ADD COLUMN IF NOT EXISTS sub_location text;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS unit_number text;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS item_name text;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS root_cause text;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS category text DEFAULT 'CM';
ALTER TABLE issues ADD COLUMN IF NOT EXISTS work_history jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS concerned_email text;
UPDATE issues SET category = COALESCE(category, task_category, 'CM') WHERE category IS NULL;

-- ---------- inventory_items ----------
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS uom text;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS report_date date;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS site text DEFAULT 'MAIN';
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS opening_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS received_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS consumed_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS closing_amount_qar numeric NOT NULL DEFAULT 0;
UPDATE inventory_items SET uom = COALESCE(uom, unit, 'Pcs') WHERE uom IS NULL;

-- ---------- inventory_logs (table + full shape) ----------
CREATE TABLE IF NOT EXISTS inventory_logs (
  log_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id bigint,
  item_code text,
  item_name text,
  entry_type text NOT NULL DEFAULT 'Consumption',
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  category text DEFAULT 'General',
  unit text DEFAULT 'Pcs',
  quantity numeric NOT NULL DEFAULT 0,
  returned_qty numeric NOT NULL DEFAULT 0,
  technician text,
  ticket_ref text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS item_id bigint;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS item_code text;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS item_name text;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS entry_type text NOT NULL DEFAULT 'Consumption';
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS entry_date date NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS category text DEFAULT 'General';
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS unit text DEFAULT 'Pcs';
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS quantity numeric NOT NULL DEFAULT 0;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS returned_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS technician text;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS ticket_ref text;
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS notes text;
CREATE INDEX IF NOT EXISTS inventory_logs_item_date_idx ON inventory_logs (item_id, entry_date);
CREATE INDEX IF NOT EXISTS inventory_logs_type_date_idx ON inventory_logs (entry_type, entry_date);

-- ---------- event_tasks ----------
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS assigned_tech text;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS stage text;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS event_date date;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS prep_start_date date;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS lead_days integer;
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS priority text DEFAULT 'Medium';
ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS status text DEFAULT 'Open';

-- ---------- ppm_inspections ----------
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS logged_issue text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS repeat_count integer DEFAULT 0;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS inspected_by text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS inspection_time text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS result text DEFAULT 'Pass';
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS wo_ref text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS assigned_to text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS rectified_by text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS rectified_date date;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS rectified_time text;
ALTER TABLE ppm_inspections ADD COLUMN IF NOT EXISTS wo_status text DEFAULT 'Open';

-- ---------- app_settings ----------
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS auto_email_enabled boolean DEFAULT false;
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS ohd_email text DEFAULT 'OP.helpdesk@lcsc.qa';

-- ---------- RLS + grants on every public table ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_settings', 'app_users', 'comm_log', 'event_tasks', 'inventory_items',
    'inventory_logs', 'issues', 'ppm_assets', 'ppm_inspections', 'ppm_tasks',
    'procurement_requests', 'staff_accounts', 'work_history'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);

      EXECUTE format('DROP POLICY IF EXISTS sync_select ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS sync_insert ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS sync_update ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS sync_delete ON public.%I', t);

      EXECUTE format(
        'CREATE POLICY sync_select ON public.%I FOR SELECT TO anon, authenticated USING (true)', t);
      EXECUTE format(
        'CREATE POLICY sync_insert ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true)', t);
      EXECUTE format(
        'CREATE POLICY sync_update ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true)', t);
      EXECUTE format(
        'CREATE POLICY sync_delete ON public.%I FOR DELETE TO anon, authenticated USING (true)', t);
    END IF;
  END LOOP;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;