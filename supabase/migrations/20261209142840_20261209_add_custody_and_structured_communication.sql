/*
# Add staff custody tracking and structured communication fields

1. New Tables
- `staff_custody_items`: the current inventory of tools, radios, vehicles, keys, and PPE assigned to staff.
  - `id`: stable UUID primary key.
  - `asset_code`: operational asset identifier.
  - `item_name`: human-readable asset name.
  - `category`: Tool, Radio / Comms, Vehicle / Buggy, Key / Access, or PPE / Equipment.
  - `serial_no`: optional serial or registration number.
  - `current_holder`: staff member currently holding the asset, when applicable.
  - `issued_by`: staff member who issued the asset.
  - `given_date`: date the current custody period began.
  - `pending_transfer_to`: recipient awaiting handover acceptance.
  - `condition_notes`: condition recorded at the latest handover.
  - `status`: In Custody, Pending Transfer, or Returned to Store.
  - `created_at`, `updated_at`: audit timestamps.
- `staff_custody_logs`: append-only operational history of issue, transfer, acceptance, and return actions.
  - `id`: stable UUID primary key.
  - `asset_id`: optional link to the custody item.
  - `asset_code`, `item_name`: snapshots retained for reporting.
  - `from_staff`, `to_staff`: custody movement participants.
  - `given_date`, `returned_date`: movement dates.
  - `condition_notes`: condition recorded for the movement.
  - `action_type`: operational movement type.
  - `created_at`: audit timestamp.

2. Modified Tables
- `comm_log`: adds structured request/action fields while retaining all existing columns for compatibility.
  - `ref_no`, `date_time`, `requester_name`, `requester_division`, `location`, `event_activity`, `priority`, `description`, `assigned_to`, `status`, `completed_time`, `notes`.

3. Security
- Both custody tables use shared single-tenant access for the existing staff app.
- Row level security is enabled with separate SELECT, INSERT, UPDATE, and DELETE policies for `anon` and `authenticated`.
- Data API grants are limited to the CRUD operations used by the app.

4. Realtime
- Both custody tables are added to `supabase_realtime` when not already present.
*/

CREATE TABLE IF NOT EXISTS public.staff_custody_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_code text NOT NULL,
  item_name text NOT NULL,
  category text NOT NULL CHECK (category IN ('Tool', 'Radio / Comms', 'Vehicle / Buggy', 'Key / Access', 'PPE / Equipment')),
  serial_no text,
  current_holder text,
  issued_by text,
  given_date date NOT NULL DEFAULT CURRENT_DATE,
  pending_transfer_to text,
  condition_notes text,
  status text NOT NULL DEFAULT 'Returned to Store' CHECK (status IN ('In Custody', 'Pending Transfer', 'Returned to Store')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_custody_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid REFERENCES public.staff_custody_items(id) ON DELETE SET NULL,
  asset_code text NOT NULL,
  item_name text NOT NULL,
  from_staff text,
  to_staff text,
  given_date date,
  returned_date date,
  condition_notes text,
  action_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS ref_no text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS date_time timestamptz;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS requester_name text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS requester_division text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS event_activity text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS priority text DEFAULT 'Medium';
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS assigned_to text;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS status text DEFAULT 'Open';
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS completed_time timestamptz;
ALTER TABLE public.comm_log ADD COLUMN IF NOT EXISTS notes text;

CREATE INDEX IF NOT EXISTS staff_custody_items_holder_idx ON public.staff_custody_items (current_holder);
CREATE INDEX IF NOT EXISTS staff_custody_items_status_idx ON public.staff_custody_items (status);
CREATE INDEX IF NOT EXISTS staff_custody_logs_asset_idx ON public.staff_custody_logs (asset_id, created_at DESC);
CREATE INDEX IF NOT EXISTS comm_log_ref_no_idx ON public.comm_log (ref_no);
CREATE INDEX IF NOT EXISTS comm_log_status_idx ON public.comm_log (status);

ALTER TABLE public.staff_custody_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_custody_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_custody_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_custody_logs TO anon, authenticated;

DROP POLICY IF EXISTS "Shared clients can read custody items" ON public.staff_custody_items;
CREATE POLICY "Shared clients can read custody items" ON public.staff_custody_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Shared clients can create custody items" ON public.staff_custody_items;
CREATE POLICY "Shared clients can create custody items" ON public.staff_custody_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Shared clients can update custody items" ON public.staff_custody_items;
CREATE POLICY "Shared clients can update custody items" ON public.staff_custody_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Shared clients can delete custody items" ON public.staff_custody_items;
CREATE POLICY "Shared clients can delete custody items" ON public.staff_custody_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Shared clients can read custody logs" ON public.staff_custody_logs;
CREATE POLICY "Shared clients can read custody logs" ON public.staff_custody_logs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Shared clients can create custody logs" ON public.staff_custody_logs;
CREATE POLICY "Shared clients can create custody logs" ON public.staff_custody_logs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Shared clients can update custody logs" ON public.staff_custody_logs;
CREATE POLICY "Shared clients can update custody logs" ON public.staff_custody_logs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Shared clients can delete custody logs" ON public.staff_custody_logs;
CREATE POLICY "Shared clients can delete custody logs" ON public.staff_custody_logs FOR DELETE TO anon, authenticated USING (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'staff_custody_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.staff_custody_items;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'staff_custody_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.staff_custody_logs;
  END IF;
END $$;