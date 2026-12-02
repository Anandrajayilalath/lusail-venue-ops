/*
# Add Unit Number and Item/Fixture fields to issues

1. Plain-English summary
- The Register Issue form now follows a 6-step location hierarchy: Building / Area, Location, Unit Number / Letter, Floor / Level, Sub-Location / Room, and Item / Fixture.
- To store each level cleanly for future Excel and repeated-item reports, every issue gets two new dedicated columns: `unit_number` (the exact unit picked in the clickable grid, e.g. 01, 02, A) and `item_name` (the affected fixture, e.g. Health Faucet, Washbasin).

2. Modified tables
- `public.issues`: adds nullable text columns `unit_number` and `item_name`. Existing rows keep `NULL` there, so no data is changed or lost.

3. Indexes
- Adds indexes on `unit_number` and `item_name` for faster repeated-item reporting.

4. Security
- No policy changes: Row Level Security and the existing shared single-venue access model stay as they are. The new columns are covered by the existing table-level grants for anon and authenticated clients.

5. Data safety
- Strictly additive (`ADD COLUMN IF NOT EXISTS`). No drops, renames, or type changes.
*/

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS unit_number text;

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS item_name text;

CREATE INDEX IF NOT EXISTS issues_unit_number_idx ON public.issues (unit_number);
CREATE INDEX IF NOT EXISTS issues_item_name_idx ON public.issues (item_name);
