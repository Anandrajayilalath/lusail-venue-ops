/*
# Add unit_number to event_tasks

1. Modified Tables
- `event_tasks`: added nullable `unit_number` (text) so Event Timeline setup
  tasks can record the exact unit (e.g. "Garage 12", "Villa 03") alongside
  Building and Location. Nullable, so existing rows are unaffected.
2. Security
- No policy changes; the table already grants full CRUD to anon + authenticated.
*/

ALTER TABLE event_tasks ADD COLUMN IF NOT EXISTS unit_number text;