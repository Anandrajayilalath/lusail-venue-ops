/*
# Start venue ticket numbers at 1001

1. Change
- Adjust the identity sequence behind `public.issues.ticket_number` so the next newly created ticket uses the existing application format beginning at `LIC-1001`.

2. Data safety
- No rows are modified or deleted.
- The database currently contains zero issue records, so restarting the unused sequence cannot collide with existing tickets.

3. Security
- No RLS, grants, or policies are changed.
*/

ALTER TABLE public.issues
ALTER COLUMN ticket_number RESTART WITH 1001;
