/*
# Add Assigned Technician to Issues

1. Modified Tables
- `issues`: new column `assigned_tech` (text) — the individual technician a
  ticket is assigned to (alongside the existing `assigned_owner` team).
2. Security
- No policy changes; column inherits existing table grants.
3. Important Notes
- Supports the Assign / Reassign Technician controls and the technician
  "My Assigned Tasks" home view.
*/

ALTER TABLE issues ADD COLUMN IF NOT EXISTS assigned_tech text;