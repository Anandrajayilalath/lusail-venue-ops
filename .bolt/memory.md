# Project memory

## Product intent & audience

- Venue operations and facility management web app for Lusail International Circuit (motorsport venue).
- Mobile-friendly, internal-staff-only (`private_mode: true`) web app for Head/Supervisors/Technicians; guest view-only option still exists.
- Core features: role-based access with corporate SSO/PIN login, 4-stage ticket management, staff roster, inventory tracker, event/PPM calendars, email/push notifications.
- Interactive venue map with zones and ticket pins.

## Brand personality & voice

- Professional, operational, efficiency-focused.
- Clarity and quick action over marketing tone; tailored for on-site staff.

## Visual design & UX direction

- Mobile-first responsive layout using Tailwind CSS; lucide-react icons (no brand icons — Microsoft SSO uses inline SVG); `@/` import alias.
- Home dashboard (Head/Supervisors): status summary cards (Total Issues, Pending / Not Closed, Ongoing, Completed / Closed); team breakdown via filters (Owner Team, Resolved By Team: FRT, MFMS / ASFM, Other Teams), not cards.
- Technicians get a focused "My Tasks" home: tabs Assigned / Pending Verification / Completed, + Register New Issue button; Settings hidden from them.
- Every ticket card shows a 4-stage visual stepper (Open → In Progress → Pending Verification → Verified & Closed) plus Task Category badge (CM / General Requirement / Event Delivery).
- Shared calendar component: monthly grid with List View | Calendar View toggle on both Event Timelines and PPM & Inspections.
- Notification bell in top bar (PWA service worker + manifest).
- Interactive Lusail map canvas: zoom buttons bottom-right (full view to 4x, auto-disable at limits), reset view, drag-to-pan with grab cursor, edge-constrained, smooth CSS transitions; pins/zones interactive while zoomed; edit mode allows dragging areas and pins.
- Duplicate/repeat warnings use prominent banner patterns: red blocker banner for active duplicates, amber advisory banner for repeat-fault detection; ticket cards carry repeat-fault badges with ticket IDs and root causes on hover.

## Decisions, constraints & rationale

- **Auth data lives in `staff_accounts` table** (no `app_users` table exists in DB); login accepts @lcsc.qa and @circuitlosail.com (case-insensitive). "Sign in with Microsoft (Corporate SSO)" wired to `/.auth/login/aad`; email + PIN form; "Forgot Password / PIN?" directs staff to Supervisors/Head or M365 SSO.
- Roles allow **Head, Admin, Supervisor, Technician**; emails require case-insensitive upsert handling.
- Full roster seeded in `staff_accounts` (15 accounts, all active, PIN 1234): OP.helpdesk@lcsc.qa (Head); Rashid Manzur (Head); Supervisors Anand Amirtharaj, Haseeb Ali, Mohamed Sinada, Nagur Shaik, M. Bilal; Technicians Abid, Hifsu, Jagan, Sajeeva, Niraj, Sukhwinder, Osama, Sabu.
- Workflow: technician "Submit Work Done" (photo/notes) → Pending Verification; only Supervisors/Head see "Verify & Close" or "Reassign / Add Follow-up Work"; all steps/reassignments logged in per-ticket `work_history`.
- Inventory (`inventory_items`, `inventory_logs`): every Consume/Return/Stock In/Edit writes to `inventory_logs` and updates state immediately; localStorage mirror as fallback. `inventory_items` extended with `report_date`, `site`, `opening_qty`, `received_qty`, `consumed_qty`, `closing_amount_qar`. Low stock flags "Low Stock — Purchase Required" and emails r.manzur@lcsc.qa, OP.helpdesk@lcsc.qa, operations@circuitlosail.com.
- **Supabase Realtime enabled** on `inventory_logs` + `inventory_items` (publication `supabase_realtime`, open RLS policies); app subscribes live with a 15-second background sync fallback — all inventory screens update without manual refresh.
- Settings "Enable Automatic Emails" master switch with editable distribution list; mailto: fallback.
- PPM Schedule Inspection modal (`PpmRoadmap.jsx`) uses `<Select>` dropdowns fed from `useApp()`: `lists.buildings/floors/locations/scopes/owners` + active `staffAccounts` (technicians), each with "Other" custom-text fallback; Location No., Room, Item, Focus stay free-text.
- Duplicate-issue detection: matches on Building+Location+Unit (or item/description) against Open / In Progress / Pending Verification tickets; registration is **blocked** until explicit "Register as Separate Issue" confirmation.
- Repeat-fault detector (shared module): scans closed/resolved tickets to classify Repeat Item Fault (same item) vs Repeat Area/Scope Fault (multiple items, same location); shows count + previous root causes in RegisterIssueModal and as a TicketCard badge.
- Tech stack constrained to vite-react + Tailwind + lucide-react; no extra UI/theme packages unless requested. Build and typecheck must pass after changes.

## Open questions & assumptions

- Email delivery is currently mailto drafts / logged payloads; no mail provider connected yet (Supabase edge function is a candidate).
- Azure SSO path (`/.auth/login/aad`) assumed provided by hosting; actual Azure app registration not confirmed.
- Admin role exists in DB but its capabilities are undefined; broader permission matrix loosely defined.
- Master list contents and full inventory item catalog not yet supplied.
- Team naming (FRT, MFMS / ASFM, Other Teams) may need validation.
- Map zone definitions and edit-mode permissions per role may need clarification.