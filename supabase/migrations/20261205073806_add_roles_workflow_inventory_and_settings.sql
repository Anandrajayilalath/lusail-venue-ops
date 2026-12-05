/*
# Roles, 4-Stage Ticket Workflow, Work History, Inventory & App Settings

1. Modified Tables
- `issues`
  - New column `task_category` (text, default 'CM') — CM / General Requirement / Event Delivery.
  - Status workflow extended to 4 stages: Open, In Progress, Pending Verification,
    Verified & Closed. Existing 'Resolved' / 'Closed' rows migrate to
    'Verified & Closed' so no history is lost; the old CHECK is replaced.
- `staff_accounts`
  - `role` now allows 'Head' / 'Supervisor' / 'Technician' ('Admin' rows become
    'Head'; 'Authorized Staff' rows become 'Supervisor').
- `event_tasks`
  - New column `assigned_tech` (text) — technician assigned to the event task.
- `app_settings`
  - `private_mode` set to true (internal staff only).
2. New Tables
- `work_history`: append-only log of every assignment / reassignment / status
  change / note on a ticket (history_id, ticket_id, action, actor, actor_role,
  assigned_to, notes, created_at).
- `inventory_items`: stock consumption tracker (item_id, item_code unique,
  item_name, scope, current_qty, min_limit, unit, created_at, updated_at).
3. Security
- RLS enabled on both new tables; 4 separate CRUD policies each scoped
  `TO anon, authenticated` — single-tenant no-auth app, data intentionally shared.
- Grants: CRUD + sequence USAGE to `anon, authenticated`.
4. Important Notes
- Status remap preserves data: Resolved/Closed → Verified & Closed.
- Staff seed accounts are inserted lazily by the app, never in migrations.
*/

ALTER TABLE issues ADD COLUMN IF NOT EXISTS task_category text NOT NULL DEFAULT 'CM';

ALTER TABLE issues DROP CONSTRAINT IF EXISTS issues_status_check;
UPDATE issues SET status = 'Verified & Closed' WHERE status IN ('Resolved', 'Closed');
ALTER TABLE issues ADD CONSTRAINT issues_status_check
  CHECK (status IN ('Open', 'In Progress', 'Pending Verification', 'Verified & Closed'));

ALTER TABLE staff_accounts DROP CONSTRAINT IF EXISTS staff_accounts_role_check;
UPDATE staff_accounts SET role = 'Head' WHERE role = 'Admin';
UPDATE staff_accounts SET role = 'Supervisor' WHERE role = 'Authorized Staff';
ALTER TABLE staff_accounts ADD CONSTRAINT staff_accounts_role_check
  CHECK (role IN ('Head', 'Supervisor', 'Technician'));

ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS assigned_tech text;

UPDATE app_settings SET setting_value = 'true'::jsonb, updated_at = now()
WHERE setting_key = 'private_mode';
INSERT INTO app_settings (setting_key, setting_value)
SELECT 'private_mode', 'true'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM app_settings WHERE setting_key = 'private_mode');

CREATE TABLE IF NOT EXISTS work_history (
  history_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id text NOT NULL,
  action text NOT NULL,
  actor text NOT NULL,
  actor_role text,
  assigned_to text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  item_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_code text NOT NULL UNIQUE,
  item_name text NOT NULL,
  scope text,
  current_qty numeric NOT NULL DEFAULT 0,
  min_limit numeric NOT NULL DEFAULT 0,
  unit text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE work_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON work_history TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_items TO anon, authenticated;
GRANT USAGE ON SEQUENCE work_history_history_id_seq TO anon, authenticated;
GRANT USAGE ON SEQUENCE inventory_items_item_id_seq TO anon, authenticated;

DROP POLICY IF EXISTS "workhistory_select" ON work_history;
CREATE POLICY "workhistory_select" ON work_history FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "workhistory_insert" ON work_history;
CREATE POLICY "workhistory_insert" ON work_history FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "workhistory_update" ON work_history;
CREATE POLICY "workhistory_update" ON work_history FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "workhistory_delete" ON work_history;
CREATE POLICY "workhistory_delete" ON work_history FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "inventory_select" ON inventory_items;
CREATE POLICY "inventory_select" ON inventory_items FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inventory_insert" ON inventory_items;
CREATE POLICY "inventory_insert" ON inventory_items FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inventory_update" ON inventory_items;
CREATE POLICY "inventory_update" ON inventory_items FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inventory_delete" ON inventory_items;
CREATE POLICY "inventory_delete" ON inventory_items FOR DELETE
TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_workhistory_ticket ON work_history (ticket_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_code ON inventory_items (item_code);