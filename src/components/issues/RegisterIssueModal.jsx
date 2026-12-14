import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Send, Mail, ChevronRight, LayoutGrid } from 'lucide-react';
import { Modal, Field, Input, Textarea, Select, Button, Badge } from '@/components/ui/Primitives';
import { PhotoPicker } from '@/components/ui/PhotoPicker';
import { UnitSelectorGrid } from '@/components/issues/UnitSelectorGrid';
import { useApp } from '@/context/AppContext';
import { PRIORITIES } from '@/data/masterLists';
import { MANAGER_ROLES } from '@/services/adminService';
import { getUnitGrid } from '@/data/unitGrids';
import { repeatFaultFor } from '@/utils/repeatFaults';
import { notifyBody, whatsappUrl, emailUrl, copyToClipboard, locationPath } from '@/utils/format';

const empty = {
  building: '',
  location: '',
  otherLocation: '',
  unitNumber: '',
  floor: '',
  subLocation: '',
  itemName: '',
  scope: '',
  rootCause: '',
  description: '',
  priority: 'Medium',
  essential: false,
  taskCategory: 'CM',
  assignedTech: '',
  assignedOwner: '',
  concernedName: '',
  concernedEmail: '',
  concernedWhatsapp: '',
};

export function RegisterIssueModal({ open, onClose }) {
  const { lists, issues, createIssue, subLocationSuggestions, buildingLocations, currentUser, staffAccounts } = useApp();
  const [form, setForm] = useState(empty);
  const [issuePhoto, setIssuePhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [created, setCreated] = useState(null);
  const [forceSeparate, setForceSeparate] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const technicians = staffAccounts.filter((a) => a.active && a.role === 'Technician');
  const isManager = MANAGER_ROLES.includes(currentUser?.role);

  // Auto-fill the assigned owner with the logged-in user's team when provided.
  const openModal = () => {
    if (open && form.assignedOwner === '' && currentUser?.team) {
      set('assignedOwner', currentUser.team);
    }
  };
  openModal();

  const unitGrid = useMemo(
    () => getUnitGrid(form.location === 'Other' ? form.otherLocation : form.location, lists.workshops),
    [form.location, form.otherLocation, lists.workshops]
  );

  // Live breadcrumb preview: Building - Location - Unit - Floor - Sub-Location - Item
  const breadcrumb = useMemo(
    () => locationPath(form),
    [form]
  );

  // Live duplicate blocker: same Building + Location + Unit (or matching
  // Item/description) on any Open / In Progress / Pending Verification ticket.
  const duplicates = useMemo(() => {
    if (!open) return [];
    const unresolved = issues.filter(
      (i) =>
        i.status === 'Open' ||
        i.status === 'In Progress' ||
        i.status === 'Pending Verification'
    );
    const norm = (s) => String(s || '').trim().toLowerCase();
    const selectedLocation = form.location === 'Other' ? form.otherLocation : form.location;
    const sameContext = (i) =>
      norm(i.building) === norm(form.building) &&
      norm(i.location) === norm(selectedLocation) &&
      (!form.unitNumber.trim() || norm(i.unitNumber) === norm(form.unitNumber));
    const sameUnit = form.building && selectedLocation && unresolved.filter(sameContext);
    const sameItem =
      form.itemName &&
      unresolved.filter(
        (i) =>
          sameContext(i) &&
          norm(i.itemName) === norm(form.itemName) &&
          (!form.description.trim() ||
            norm(i.description).includes(norm(form.description.trim())) ||
            norm(form.description.trim()).includes(norm(i.description)))
      );
    const seen = new Set();
    return [...(sameUnit || []), ...(sameItem || [])].filter((i) => {
      if (seen.has(i.id)) return false;
      seen.add(i.id);
      return true;
    });
  }, [issues, form, open]);

  // Repeat-cause detector over closed/resolved history.
  const repeatFault = useMemo(() => {
    if (!open || !form.building) return null;
    return repeatFaultFor(
      {
        ...form,
        location: form.location === 'Other' ? form.otherLocation : form.location,
      },
      issues
    );
  }, [issues, form, open]);

  const blockedByDuplicate = duplicates.length > 0 && !forceSeparate;

  const valid =
    form.building &&
    form.location &&
    (form.location !== 'Other' || form.otherLocation.trim()) &&
    form.floor &&
    form.itemName &&
    form.scope &&
    form.description.trim() &&
    form.assignedOwner;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setSaveError('');
    try {
      const issue = await createIssue({
        ...form,
        location: form.location === 'Other' ? form.otherLocation.trim() : form.location,
        issuePhoto: issuePhoto?.blob || null,
      });
      setCreated(issue);
    } catch {
      setSaveError('The issue could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    setForm(empty);
    setIssuePhoto(null);
    setSaveError('');
    setCreated(null);
    setForceSeparate(false);
    onClose();
  };

  const sendWhatsApp = (issue) => {
    const phone = issue.concernedWhatsapp || '';
    window.open(whatsappUrl(phone, notifyBody(issue)), '_blank');
  };

  const sendEmail = (issue) => {
    window.location.href = emailUrl(
      issue.concernedEmail,
      `LIC Issue ${issue.id} — ${breadcrumb}`,
      notifyBody(issue)
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      disableBackdropClose
      title={created ? 'Issue Registered' : 'Register New Issue'}
      subtitle={
        created
          ? 'Share the ticket with the assigned team'
          : 'Record a facility observation at Lusail International Circuit'
      }
      maxWidth="max-w-2xl"
    >
      {created ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <CheckCircle2 className="text-emerald-400 shrink-0" size={24} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-200">
                Ticket {created.id} created successfully
              </p>
              <p className="text-xs text-emerald-300/80 break-words">
                {locationPath(created)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button variant="whatsapp" onClick={() => sendWhatsApp(created)}>
              <Send size={15} /> Send via WhatsApp
            </Button>
            <Button variant="email" onClick={() => sendEmail(created)}>
              <Mail size={15} /> Send via Email
            </Button>
          </div>
          <Button variant="secondary" className="w-full" onClick={close}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {/* live breadcrumb path preview */}
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 flex items-center gap-1.5 flex-wrap text-xs">
            <span className="text-sky-300 font-medium mr-1">Path:</span>
            {breadcrumb ? (
              breadcrumb.split(' - ').map((seg, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  {i > 0 && <ChevronRight size={11} className="text-slate-500" />}
                  <span className="text-slate-100">{seg}</span>
                </span>
              ))
            ) : (
              <span className="text-slate-500">
                Select building and location to see the live path…
              </span>
            )}
          </div>

          {/* duplicate blocker — requires explicit confirmation to continue */}
          {duplicates.length > 0 && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-3">
              <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold mb-2">
                <AlertTriangle size={14} /> Existing ticket already open at this location / item
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {duplicates.map((d) => (
                  <div
                    key={d.id}
                    className="text-xs bg-slate-900/60 rounded-lg px-2.5 py-1.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-rose-200">{d.id}</span>
                      <Badge className="bg-slate-700/60 text-slate-300 border-slate-600">
                        {d.status}
                      </Badge>
                    </div>
                    <p className="text-slate-300 truncate">{d.description}</p>
                    <p className="text-slate-500">
                      Assigned: {d.assignedTech || d.assignedOwner || '—'}
                    </p>
                  </div>
                ))}
              </div>
              {blockedByDuplicate ? (
                <button
                  type="button"
                  onClick={() => setForceSeparate(true)}
                  className="mt-2 w-full rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 transition"
                >
                  These are separate — Register as Separate Issue
                </button>
              ) : (
                <p className="mt-2 text-[11px] text-amber-300/90">
                  Confirmed as a separate issue — you can submit below.
                </p>
              )}
            </div>
          )}

          {/* repeat-fault detector */}
          {repeatFault && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                <AlertTriangle size={14} /> {repeatFault.kind} — {repeatFault.count}x
              </div>
              <p className="text-[11px] text-amber-200/80 mt-1">
                Past tickets: {repeatFault.ticketIds.join(', ')}
              </p>
              {repeatFault.rootCauses.length > 0 && (
                <p className="text-[11px] text-amber-200/80">
                  Previous root causes: {repeatFault.rootCauses.join(' · ')}
                </p>
              )}
            </div>
          )}

          {/* 1. Building / Area */}
          <Field label="1. Building / Area" required>
            <Select
              value={form.building}
              onChange={(e) => {
                set('building', e.target.value);
                set('location', '');
                set('unitNumber', '');
                set('otherLocation', '');
              }}
            >
              <option value="">Select building</option>
              {lists.buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>

          {/* 2. Location — filtered by the Building → Location mapping */}
          <Field label="2. Location" required>
            <Select
              value={form.location}
              onChange={(e) => {
                set('location', e.target.value);
                set('unitNumber', '');
              }}
            >
              <option value="">Select location</option>
              {(buildingLocations[form.building] || lists.locations).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>

          {/* 2b. Free-text location when "Other" is chosen */}
          {form.location === 'Other' && (
            <Field label="2b. Specify Location" required>
              <Input
                value={form.otherLocation}
                onChange={(e) => set('otherLocation', e.target.value)}
                placeholder="Type the location…"
              />
            </Field>
          )}

          {/* 3. Unit Number / Letter — clickable grid */}
          <UnitSelectorGrid
            location={form.location}
            workshopItems={lists.workshops}
            issues={issues}
            value={form.unitNumber}
            onSelect={(unit) => set('unitNumber', unit)}
            onTextFallback={(text) => set('unitNumber', text)}
          />

          {/* 4. Floor / Level */}
          <Field label="4. Floor / Level" required>
            <Select value={form.floor} onChange={(e) => set('floor', e.target.value)}>
              <option value="">Select floor</option>
              {lists.floors.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </Field>

          {/* 5. Sub-Location / Room */}
          <Field label="5. Sub-Location / Room">
            <Input
              list="sub-location-suggestions"
              value={form.subLocation}
              onChange={(e) => set('subLocation', e.target.value)}
              placeholder="Select or type a room (e.g. Kitchen, Corridor)"
            />
            <datalist id="sub-location-suggestions">
              {lists.subLocations.map((s) => (
                <option key={s} value={s} />
              ))}
              {subLocationSuggestions
                .filter((s) => !lists.subLocations.includes(s))
                .map((s) => (
                  <option key={s} value={s} />
                ))}
            </datalist>
          </Field>

          {/* 6. Item / Fixture */}
          <Field label="6. Item / Fixture" required>
            <Input
              list="item-fixture-suggestions"
              value={form.itemName}
              onChange={(e) => set('itemName', e.target.value)}
              placeholder="Select or type a fixture (e.g. Health Faucet)"
            />
            <datalist id="item-fixture-suggestions">
              {lists.items.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>

          {/* 7. Scope, Root Cause, Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="7. Scope" required>
              <Select
                value={form.scope}
                onChange={(e) => set('scope', e.target.value)}
              >
                <option value="">Select scope</option>
                {lists.scopes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Root Cause">
              <Select
                value={form.rootCause}
                onChange={(e) => set('rootCause', e.target.value)}
              >
                <option value="">Select root cause</option>
                {lists.rootCauses.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Description / Observation" required>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Short defect note (e.g. Low force, Damaged, Leaking)"
            />
          </Field>

          <PhotoPicker
            label="Add Observation / Issue Photo"
            value={issuePhoto}
            onChange={setIssuePhoto}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Task Category" required>
              <Select
                value={form.taskCategory}
                onChange={(e) => set('taskCategory', e.target.value)}
              >
                {['CM', 'General Requirement', 'Event Delivery'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" required>
              <Select
                value={form.priority}
                onChange={(e) => set('priority', e.target.value)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Assigned Owner Team" required>
              <Select
                value={form.assignedOwner}
                onChange={(e) => set('assignedOwner', e.target.value)}
              >
                <option value="">Select owner team</option>
                {lists.owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {isManager && (
            <Field label="Assign Technician" hint="Optional — routes the ticket to their My Assigned Tasks view">
              <Select
                value={form.assignedTech}
                onChange={(e) => set('assignedTech', e.target.value)}
              >
                <option value="">— Select technician —</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.fullName}>
                    {t.fullName}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <label className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/40 px-3.5 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.essential}
              onChange={(e) => set('essential', e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            <div>
              <span className="text-sm text-slate-200 font-medium">
                Essential Issue
              </span>
              <p className="text-[11px] text-slate-400">
                Must be cleared before the next event
              </p>
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Concerned Person Name">
              <Input
                value={form.concernedName}
                onChange={(e) => set('concernedName', e.target.value)}
                placeholder="Full name"
              />
            </Field>
            <Field label="Concerned Person Email">
              <Input
                type="email"
                value={form.concernedEmail}
                onChange={(e) => set('concernedEmail', e.target.value)}
                placeholder="name@example.qa"
              />
            </Field>
            <Field label="WhatsApp Number" hint="Default prefix  (Qatar)">
              <Input
                inputMode="tel"
                value={form.concernedWhatsapp}
                onChange={(e) => set('concernedWhatsapp', e.target.value)}
                placeholder="XXXXXXXXXXX"
              />
            </Field>
          </div>

          {saveError && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {saveError}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={close} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!valid || saving || blockedByDuplicate}
              className="flex-1"
            >
              {saving ? 'Saving…' : 'Register Issue'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
