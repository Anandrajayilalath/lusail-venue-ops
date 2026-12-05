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

## Decisions, constraints & rationale

- **Auth data lives in `staff_accounts` table** (no `app_users` table exists in DB); login accepts @lcsc.qa and @circuitlosail.com (case-insensitive). "Sign in with Microsoft (Corporate SSO)" wired to `/.auth/login/aad`; email + PIN form; "Forgot Password / PIN?" directs staff to Supervisors/Head or M365 SSO.
- Role check constraint on `staff_accounts` was dropped/replaced — roles now allow **Head, Admin, Supervisor, Technician**. Case-sensitivity in emails (e.g. `OP.helpdesk@lcsc.qa`) required case-insensitive upsert handling.
- Full roster seeded in `staff_accounts`, all active with PIN 1234 (15 accounts): OP.helpdesk@lcsc.qa (Head); Rashid Manzur (Head, r.manzur@lcsc.qa); Supervisors Anand Amirtharaj, Haseeb Ali, Mohamed Sinada, Nagur Shaik, M. Bilal; Technicians Abid, Hifsu, Jagan, Sajeeva, Niraj, Sukhwinder, Osama, Sabu (mostly @circuitlosail.com).
- Settings → Staff User Accounts: Admin/Supervisor can add staff, edit emails/roles, one-click reset PIN to 1234.
- Workflow: technician "Submit Work Done" (photo/notes) → Pending Verification (not closed); only Supervisors/Head see "Verify & Close" or "Reassign / Add Follow-up Work"; all steps/reassignments logged in per-ticket `work_history`. Managers can assign technician at registration.
- Inventory tab (`inventory_items`): Item Code, Name, Scope/Category, Current Qty, Min Limit, Unit; Log Consumption (also offered to technicians at work submission); low stock (qty ≤ min) flags "Low Stock — Purchase Required" and emails r.manzur@lcsc.qa, OP.helpdesk@lcsc.qa, operations@circuitlosail.com.
- Settings has "Enable Automatic Emails" master switch with editable distribution list; triggers on registration/assignment (with issue photo link), upcoming event tasks, PPM due reminders, low-stock alerts; mailto: fallback.
- Map controls shared across staff and visitor views; zoom controls for quick inspection of crowded zones (Paddock, Pit Building).
- Tech stack constrained to vite-react + Tailwind + lucide-react; no extra UI/theme packages unless requested. Build and typecheck must pass after changes.

## Open questions & assumptions

- Email delivery is currently mailto drafts / logged payloads; no mail provider connected yet (Supabase edge function is a candidate).
- Azure SSO path (`/.auth/login/aad`) assumed to be provided by hosting; actual Azure app registration not confirmed.
- Exact role/permission matrix beyond Head/Admin/Supervisor/Technician distinctions still loosely defined (Admin role exists in DB but its capabilities are undefined).
- Master list contents and full inventory item catalog not yet supplied.
- Team naming (FRT, MFMS / ASFM, Other Teams) may need validation.
- Map zone definitions and edit-mode permissions per role may need clarification.