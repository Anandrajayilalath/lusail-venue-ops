# Project memory

## Product intent & audience

- Venue operations and facility management web app for Lusail International Circuit (motorsport venue).
- Mobile-friendly, internal-staff-only web app for Head/Supervisors/Technicians; guest view-only option still exists.
- Core features: role-based access (SSO/PIN login), 4-stage ticket management, staff roster, inventory with monthly reporting, event/PPM calendars, notifications, interactive venue map, structured comms request log, staff custody/handover of assets.

## Brand personality & voice

- Professional, operational, efficiency-focused; clarity and quick action over marketing tone for on-site staff.

## Visual design & UX direction

- Tailwind CSS, lucide-react icons (no brand icons — SSO uses inline SVG); `@/` alias.
- Home dashboard (Head/Supervisors): status summary cards; team breakdown via filters (Owner Team, Resolved By Team: FRT, MFMS / ASFM, Other Teams).
- Technicians get focused "My Tasks" home (Assigned / Pending Verification / Completed tabs) plus a sub-tab "My Assigned Items"; Settings hidden from them.
- Ticket cards: 4-stage stepper (Open → In Progress → Pending Verification → Verified & Closed) + Task Category badge (CM / General Requirement / Event Delivery).
- **Issues board is gallery-only** (2-col grid on desktop, stacked on mobile); row-view toggle removed by user request — do not reintroduce. Card shows ID + badges + inline status, metadata, assign dropdown + action buttons, ISSUE/CLOSED photo thumbnails.
- Issue photos: CLOSED thumbnail renders actual `<img>` when a completion photo exists (alias-aware across closed-photo field variants, incl. history fallback); lightbox preview for ISSUE/CLOSED thumbnails on cards and in Verify modal Before/After comparison.
- Resolve modal: canvas-based compression (max 1000px, JPEG q0.75 → base64 data URL) with immediate live preview before submit — mirror the initial issue photo flow for any future photo pickers.
- Shared calendar component with List/Calendar toggle on Event Timelines and PPM & Inspections.
- Notification bell in top bar (PWA service worker + manifest); @Tagged Updates banner atop MyAssignedTasks.
- Interactive Lusail map canvas: zoom (to 4x), reset, drag-pan, edge-constrained, edit mode.
- Duplicate/repeat warnings: red blocker banner (active duplicates), amber advisory (repeat faults) with ticket IDs + root causes on hover.
- CommunicationLog: full-width, mobile-scrollable Operations Request & Action Log table with KPI counters and Log Request / Refresh / Export CSV — no chat sidebar.
- InventoryTab: Category pills + search, month picker + status filter, Summary View vs Monthly 1–31 Daily Sheet toggle with green-highlighted consumption days; delete buttons with confirmation.

## Decisions, constraints & rationale

- **Auth lives in `staff_accounts`**; login accepts @lcsc.qa and @circuitlosail.com (case-insensitive); Microsoft SSO → `/.auth/login/aad`; email + PIN form. Roles: Head, Admin, Supervisor, Technician. No credentials in code/memory.
- Workflow: "Submit Work Done" (photo/notes) → Pending Verification; only Supervisors/Head verify/close or reassign; all steps logged in `work_history`.
- **Resolve photo save fixed end-to-end**: Resolve picker compresses via canvas and now explicitly writes `closed_photo` (text, base64 data URL) in the Supabase `.update()` and local state; Supabase errors surfaced, never silent. Column `issues.closed_photo` confirmed to already exist — no migration needed.
- Photo fallback chain: `closed_photo` field variants → work-history/activity notes for older tickets.
- Duplicate detection: building (case-insensitive) + location (or customLocation) + unitNumber; repeat-fault history scoped to same building+location (or building+itemName).
- Inventory (`inventory_items`, `inventory_logs`): every write logs with Supabase Realtime + 15s fallback; log deletion reconciles currentQty; month stats computed from logs; CSV exports summary + daily breakdown. Low-stock alerts email fixed distribution list.
- Settings has "Enable Automatic Emails" master switch; mailto: fallback (no mail provider connected).
- PPM modal uses `<Select>` dropdowns from `useApp()` with "Other" fallback; Location No., Room, Item, Focus stay free-text.
- `staff_custody_items` / `staff_custody_logs` tables: open RLS, Realtime; custody flow = technician view held items, Transfer to Staff, Accept Handover, Return to Store; InventoryTab has Assigned Tools & Vehicles sub-tab.
- Tech stack: vite-react + Tailwind + lucide-react only; typecheck and production build must pass after changes.

## Open questions & assumptions

- LIC-1017 has only `issue.jpg` stored — no completion photo in record, storage, or history; it must be re-resolved with a new photo to get a CLOSED thumbnail. (LIC-1016/1011 previously confirmed same.)
- Email delivery is mailto/logged payloads; Supabase edge function is a candidate for real sending.
- Azure SSO path assumed provided by hosting; app registration unconfirmed.
- Admin role capabilities undefined; permission matrix loosely defined.
- Master list contents and full inventory catalog not yet supplied.
- Team naming (FRT, MFMS / ASFM) may need validation.
- Map zone definitions and edit-mode permissions per role may need clarification.
- Push notifications for custody transfers/@tagging assumed working via existing pipeline; untested in-app.