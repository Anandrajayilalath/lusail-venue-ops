/*
# Add closed_photo column to issues (completion / after photo)

1. Purpose
- Ensures a dedicated text column exists for the Closed / After (completion)
  photo path so photo references are never stripped from updates.
- The app historically used `resolved_photo_path` for this purpose; that column
  already exists and continues to be the primary source of truth.

2. Modified Tables
- `issues`: adds `closed_photo text` (nullable), backfilled from
  `resolved_photo_path` for all existing rows. No existing data is changed or
  removed.

3. Security
- No RLS changes: the table already has RLS enabled with shared-client CRUD
  policies; the new column inherits table-level grants.

4. Notes
- Idempotent: safe to re-run (IF NOT EXISTS, backfill only touches NULLs).
*/

ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS closed_photo text;

UPDATE public.issues
SET closed_photo = resolved_photo_path
WHERE closed_photo IS NULL AND resolved_photo_path IS NOT NULL;
