# Project memory

## Product intent & audience

- Venue operations and facility management web app for Lusail International Circuit (motorsport venue).
- Mobile-friendly PWA-style web app for operations staff and facility teams.
- Core features: role-based access, ticket/issue management, pre-loaded master lists, instant WhatsApp or email notifications.
- Interactive venue map with zones and ticket pins; accessible to both staff and public visitors.

## Brand personality & voice

- Professional, operational, efficiency-focused.
- Clarity and quick action over marketing tone; tailored for on-site staff.

## Visual design & UX direction

- Mobile-first responsive layout using Tailwind CSS.
- Home dashboard uses status-based summary cards: Total Issues, Pending / Not Closed, Ongoing, Completed / Closed.
- No team-resolution cards on the dashboard; team breakdown is accessed via filtering.
- Filtering supports Owner Team (assigned) and Resolved By Team (FRT, MFMS / ASFM, Other Teams).
- Interactive Lusail map canvas with zoom in/out buttons (bottom-right), reset-view button, and drag-to-pan when zoomed.
  - Zoom range: full view to 4x magnification; buttons auto-disable at limits.
  - Smooth CSS transitions for fluid zoom; cursor changes to grab hand when panning.
  - Map constrained so it cannot be dragged off its edges.
  - Ticket pins and zones remain interactive while zoomed; edit mode still allows dragging areas and pins.
- Icons via lucide-react; component imports via `@/` alias.

## Decisions, constraints & rationale

- Dashboard intentionally shows operational status totals only to reduce clutter on the home screen.
- Team-based resolution (FRT, MFMS / ASFM, Other Teams) moved to filters rather than fixed cards, giving staff on-demand visibility without crowding the dashboard.
- Zoom controls placed directly on map canvas (not external toolbar) so staff can quickly inspect crowded zones like Paddock or Pit Building.
- Map controls shared across staff and visitor views for consistent UX.
- Tech stack constrained to vite-react + Tailwind CSS + lucide-react; no extra UI/theme packages unless explicitly requested.
- Build and typecheck must pass after changes.

## Open questions & assumptions

- Exact role definitions and permission matrix not yet specified.
- Ticket/issue data model and status enum (Pending, Ongoing, Completed/Closed inferred) need confirmation.
- Content and structure of pre-loaded master lists not detailed.
- WhatsApp/email notification integration method and provider not specified.
- FRT, MFMS / ASFM team naming and full team roster may need validation.
- Map zone definitions and edit-mode permissions for staff vs visitors may need clarification.