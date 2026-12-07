/*
# Enable Supabase Realtime for inventory tables

1. Purpose
- Adds `inventory_items` and `inventory_logs` to the `supabase_realtime`
  publication so every signed-in screen receives live row-change events.
  When a technician consumes, returns, or stocks-in an item, all other open
  screens update instantly without a manual refresh.

2. Tables
- `inventory_items` (Stock Master Balance) — added to realtime publication.
- `inventory_logs` (Consumption Log / Stock In / Return Log) — added to realtime
  publication.

3. Security
- Realtime events pass through the same RLS policies already enabled on both
  tables (shared-read policies for this single-tenant internal staff app), so
  no additional grants are required.

4. Notes
- Idempotent: `ALTER PUBLICATION ... ADD TABLE` is skipped if the table is
  already in the publication.
- Re-runnable safely; no data is modified.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'inventory_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'inventory_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_logs;
  END IF;
END $$;