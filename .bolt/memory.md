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
- **Issues board is gallery-only** (2-col grid on desktop, stacked on mobile); the Row/Gallery view toggle was removed by user request — do not reintroduce cramped row layouts. Card shows ID + badges + inline status, title/location/trade metadata, assign dropdown + action buttons, and ISSUE/CLOSED photo thumbnails.
- Issue card photos: CLOSED thumbnail renders the actual `<img>` whenever a completion photo exists (alias-aware across all closed-photo field variants), visible both in Pending Verification and Verified & Closed; placeholder only when no photo stored yet. Clicking ISSUE or CLOSED thumbnails (on cards and in the Verify modal Before/After comparison) opens a full-size lightbox preview modal for supervisor zoom/verification.
- Shared calendar component with List/Calendar toggle on Event Timelines and PPM & Inspections.
- Notification bell in top bar (PWA service worker + manifest); @Tagged Updates banner atop MyAssignedTasks.
- Interactive Lusail map canvas: zoom (to 4x), reset, drag-pan, edge-constrained, edit mode for areas/pins.
- Duplicate/repeat warnings: red blocker banner (active duplicates), amber advisory (repeat faults); repeat-fault badges with ticket IDs and root causes on hover.
- CommunicationLog is a full-width, mobile-scrollable (overflow-x-auto) Operations Request & Action Log table with top KPI counters (Total, Open/Pending, In Progress, Resolved) and Log Request / Refresh / Export CSV — no chat sidebar.
- InventoryTab: Store Category pills + search, Month picker (`<input type="month">` + All Months) and Status filter (Low Stock · Alert OHD / In Stock / Out of Stock (0)); Summary View vs Monthly 1–31 Daily Sheet toggle with green-highlighted consumption days; delete (Trash2) buttons on all log rows with confirmation.

## Decisions, constraints & rationale

- **Auth lives in `staff_accounts`** (no `app_users`); login accepts @lcsc.qa and @circuitlosail.com (case-insensitive); Microsoft SSO → `/.auth/login/aad`; email + PIN form. Roles: Head, Admin, Supervisor, Technician.
- Roster seeded (15 active accounts, PIN 1234): OP.helpdesk@lcsc.qa + Rashid Manzur (Head); Supervisors Anand Amirtharaj, Haseeb Ali, Mohamed Sinada, Nagur Shaik, M. Bilal; Technicians Abid, Hifsu, Jagan, Sajeeva, Niraj, Sukhwinder, Osama, Sabu.
- Workflow: "Submit Work Done" (photo/notes) → Pending Verification; only Supervisors/Head verify/close or reassign; all steps logged in `work_history`.
- Duplicate detection: active-duplicate warning requires building match (case-insensitive) + location (or customLocation for "Other") + unitNumber (when entered); repeat-fault history scoped to same building+location (or building+itemName).
- Inventory (`inventory_items`, `inventory_logs`): every Consume/Return/Stock In/Edit/Delete writes logs with live Supabase Realtime (publication `supabase_realtime`, open RLS) + 15s sync fallback; `refreshInventory` reference bug fixed. Log deletion reconciles currentQty. Month-specific stats (QTY Received, Consumption, TBC in ERP, Remaining Stock) computed from `inventory_logs` by date; CSV exports summary + daily breakdown.
- `inventory_items` includes `report_date`, `site`, `opening_qty`, `received_qty`, `consumed_qty`, `closing_amount_qar`. Low-stock flags email r.manzur@lcsc.qa, OP.helpdesk@lcsc.qa, operations@circuitlosail.com.
- Settings has "Enable Automatic Emails" master switch with editable distribution list; mailto: fallback.
- PPM modal uses `<Select>` dropdowns from `useApp()` (`lists.buildings/floors/locations/scopes/owners` + staffAccounts) with "Other" fallback; Location No., Room, Item, Focus stay free-text.
- **`staff_custody_items`** (asset_code, item_name, category [Tool / Radio-Comms / Vehicle-Buggy / Key-Access / PPE-Equipment], serial_no, current_holder, issued_by, given_date, pending_transfer_to, condition_notes, status [In Custody / Pending Transfer / Returned to Store]) and **`staff_custody_logs`** (from_staff, to_staff, dates, action_type) — open RLS, Realtime enabled.
- Custody flow: technicians see held items (Given Date, Condition), Transfer to Staff modal (recipient dropdown + condition note + push notification), Accept Handover for incoming transfers, Return to Store; InventoryTab has Assigned Tools & Vehicles sub-tab for issue + custody log export.
- Issues page fixes were display-only: no DB records altered; photo rendering resolves multiple possible completion-photo field names behind one display URL.
- Tech stack: vite-react + Tailwind + lucide-react only; build and typecheck must pass after changes.

## Open questions & assumptions

- LIC-1016 and LIC-1011 confirmed to have no closed-photo stored yet; thumbnails appear once technicians submit completion photos.
- Email delivery is mailto/logged payloads; no mail provider connected (Supabase edge function candidate).
- Azure SSO path assumed provided by hosting; app registration unconfirmed.
- Admin role capabilities undefined; permission matrix loosely defined.
- Master list contents and full inventory catalog not yet supplied.
- Team naming (FRT, MFMS / ASFM) may need validation.
- Map zone definitions and edit-mode permissions per role may need clarification.
- Push notifications for custody transfers/@tagging assumed working via existing pushNotification pipeline; untested in-app.