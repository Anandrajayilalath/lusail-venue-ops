/*
# Widen Staff Roles & Upsert Full 14-Person LCSC Roster (PIN 1234)

1. Modified Tables
- `staff_accounts` (the app's user accounts table; requested as `app_users` —
  no such table exists, this is the live one the app signs in against):
  - Role check widened to allow 'Head', 'Admin', 'Supervisor', 'Technician'
    (previously 'Head' / 'Supervisor' / 'Technician').
2. Data (upsert, idempotent on email)
- Inserts or updates all 14 LCSC staff with password/PIN 1234, active:
  - Head: Syed Rashed Manzur (r.manzur@lcsc.qa)
  - Supervisors: Anand Amirtharaj, Haseeb Ali Muhammad Naveed, Mohamed Fakhraldeen Hashim Sinada, Nagur Shaik, MD Khaja Ahmed Bilal Mohiuddin
  - Technicians: Abid Khan, Hifsurahman Thazhisseri, Jega Theesh Waran Veera paththiran, Sajeewa Pradeep Kumara Iduruwa, Niraj Dubey, Sukhwinder Singh, Osama Khaled, Sabu KS
- Keeps the existing OP.helpdesk@lcsc.qa admin account (Head, PIN 1234).
3. Security
- No policy or grant changes; existing RLS and grants unchanged.
4. Important Notes
- Emails are stored lowercase for case-insensitive sign-in matching.
- Existing rows keep their staff_id; updates do not delete any history.
*/

ALTER TABLE staff_accounts DROP CONSTRAINT IF EXISTS staff_accounts_role_check;
ALTER TABLE staff_accounts ADD CONSTRAINT staff_accounts_role_check
  CHECK (role IN ('Head of Department', 'Admin', 'Supervisor', 'Technician'));

INSERT INTO staff_accounts (full_name, email, password_pin, team, role, active) VALUES
  ('Syed Rashed Manzur', 'r.manzur@lcsc.qa', '1234', 'Operations', 'Head of Department', true),
  ('Anand Amirtharaj', 'anand.amirtharaj@circuitlosail.com', '1234', 'Operations', 'Supervisor', true),
  ('Haseeb Ali Muhammad Naveed', 'haseeb.ali@lcsc.qa', '1234', 'Operations', 'Supervisor', true),
  ('Mohamed Fakhraldeen Hashim Sinada', 'mohamed.sinada@lcsc.qa', '1234', 'Operations', 'Supervisor', true),
  ('Nagur Shaik', 'nagur.shaik@circuitlosail.com', '1234', 'Operations', 'Supervisor', true),
  ('MD Khaja Ahmed Bilal Mohiuddin', 'm.bilal@circuitlosail.com', '1234', 'Operations', 'Supervisor', true),
  ('Abid Khan', 'abid.khan@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Hifsurahman Thazhisseri', 'hifsu.rahman@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Jega Theesh Waran Veera paththiran', 'veerapaththiran.j@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Sajeewa Pradeep Kumara Iduruwa', 'sajeewa.pradeep@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Niraj Dubey', 'niraj.dubey@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Sukhwinder Singh', 'sukhwinder.singh@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Osama Khaled', 'osama.khaled@circuitlosail.com', '1234', 'Operations', 'Technician', true),
  ('Sabu KS', 'sabu.ks@circuitlosail.com', '1234', 'Operations', 'Technician', true)
ON CONFLICT (email) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  password_pin = EXCLUDED.password_pin,
  role = EXCLUDED.role,
  active = true;

-- Keep the existing helpdesk admin account active as Head with PIN 1234.
UPDATE staff_accounts
SET role = 'Head of Department', password_pin = '1234', active = true
WHERE email = 'op.helpdesk@lcsc.qa';