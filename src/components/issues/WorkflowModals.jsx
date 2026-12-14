import { useEffect, useState } from 'react';
import { CheckCircle2, UserPlus, History, Save, Send } from 'lucide-react';
import { Modal, Field, Input, Textarea, Select, Button } from '@/components/ui/Primitives';
import { PhotoPicker } from '@/components/ui/PhotoPicker';
import { PhotoLightbox } from '@/components/ui/PhotoLightbox';
import { useApp } from '@/context/AppContext';
import { formatDateTime, whatsappUrl, emailUrl, notifyBody, locationPath } from '@/utils/format';

export const ISSUE_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const ISSUE_TASK_CATEGORIES = ['CM', 'General Requirement', 'Event Delivery'];

// Staff edit for ticket details — every change is recorded in the work history.
// Opens the full registration form pre-filled, supports replacing/removing the
// observation photo, and offers Save & Reshare to push the update like a new ticket.
export function EditIssueModal({ issue, onClose }) {
  const { updateIssue, addWorkHistory, lists, staffAccounts, uploadIssuePhoto, clearIssuePhoto } = useApp();
  const [form, setForm] = useState({
    description: issue.description || '',
    priority: issue.priority || 'Medium',
    taskCategory: issue.taskCategory || 'CM',
    scope: issue.scope || '',
    building: issue.building || '',
    floor: issue.floor || '',
    location: issue.location || '',
    subLocation: issue.subLocation || '',
    unitNumber: issue.unitNumber || '',
    itemName: issue.itemName || '',
    assignedOwner: issue.assignedOwner || '',
    assignedTech: issue.assignedTech || '',
    essential: issue.essential === true,
  });
  // null = untouched · { mode: 'new', file } = replacement · { mode: 'removed' } = cleared
  const [photoState, setPhotoState] = useState(
    issue.issuePhotoUrl ? { mode: 'existing', previewUrl: issue.issuePhotoUrl } : null
  );
  const [savedIssue, setSavedIssue] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (reshare) => {
    setSaving(true);
    setError('');
    try {
      await updateIssue(issue.id, {
        description: form.description,
        priority: form.priority,
        taskCategory: form.taskCategory,
        scope: form.scope,
        building: form.building,
        floor: form.floor,
        location: form.location,
        subLocation: form.subLocation,
        unitNumber: form.unitNumber,
        itemName: form.itemName,
        assignedOwner: form.assignedOwner,
        assignedTech: form.assignedTech,
        essential: form.essential,
      });
      if (photoState?.mode === 'new') await uploadIssuePhoto(issue.id, photoState.file.blob);
      if (photoState?.mode === 'removed') await clearIssuePhoto(issue.id);
      await addWorkHistory({
        ticketId: issue.id,
        action: 'Details Edited',
        notes: reshare ? 'Ticket details + photo updated, reshared to teams.' : 'Ticket details updated via Edit.',
      });
      if (reshare) {
        setSavedIssue({ ...issue, ...form, issuePhotoUrl: photoState?.mode === 'existing' ? photoState.previewUrl : photoState?.mode === 'new' ? photoState.file.previewUrl : null });
      } else {
        onClose();
      }
    } catch {
      setError('Could not save the changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const reshareWhatsApp = () => {
    window.open(whatsappUrl(savedIssue.concernedWhatsapp || '974', notifyBody(savedIssue)), '_blank');
  };
  const reshareEmail = () => {
    window.location.href = emailUrl(
      savedIssue.concernedEmail,
      `LIC Issue ${savedIssue.id} — ${savedIssue.building} ${savedIssue.location}`,
      notifyBody(savedIssue)
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      disableBackdropClose
      title={savedIssue ? `Issue ${savedIssue.id} Updated` : `Edit Issue — ${issue.id}`}
      subtitle={savedIssue ? 'Share the updated ticket with the assigned team' : 'Full registration form — changes are saved and logged in the work history'}
      maxWidth="max-w-2xl"
    >
      {savedIssue ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <CheckCircle2 className="text-emerald-400 shrink-0" size={24} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-200">
                Ticket {savedIssue.id} updated successfully
              </p>
              <p className="text-xs text-emerald-300/80 break-words">
                {locationPath(savedIssue)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button variant="whatsapp" onClick={reshareWhatsApp}>
              <Send size={15} /> Reshare via WhatsApp
            </Button>
            <Button variant="email" onClick={reshareEmail}>
              <Mail size={15} /> Reshare via Email
            </Button>
          </div>
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
      <form onSubmit={(e) => { e.preventDefault(); save(false); }} className="space-y-3">
        <Field label="Description" required>
          <Textarea
            rows={3}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set('priority', e.target.value)}>
              {ISSUE_PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Task Category">
            <Select value={form.taskCategory} onChange={(e) => set('taskCategory', e.target.value)}>
              {ISSUE_TASK_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Scope">
            <Input value={form.scope} onChange={(e) => set('scope', e.target.value)} />
          </Field>
          <Field label="Assigned Owner">
            <Input value={form.assignedOwner} onChange={(e) => set('assignedOwner', e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Building">
            <Input value={form.building} onChange={(e) => set('building', e.target.value)} />
          </Field>
          <Field label="Floor">
            <Input value={form.floor} onChange={(e) => set('floor', e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Location">
            <Input value={form.location} onChange={(e) => set('location', e.target.value)} />
          </Field>
          <Field label="Sub-Location">
            <Input value={form.subLocation} onChange={(e) => set('subLocation', e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit Number">
            <Input value={form.unitNumber} onChange={(e) => set('unitNumber', e.target.value)} />
          </Field>
          <Field label="Item Name">
            <Input value={form.itemName} onChange={(e) => set('itemName', e.target.value)} />
          </Field>
        </div>

        <Field label="Assign Technician" hint="Leave empty to keep the current assignment">
          <Select value={form.assignedTech} onChange={(e) => set('assignedTech', e.target.value)}>
            <option value="">— No technician assigned —</option>
            {staffAccounts.filter((a) => a.active && a.role === 'Technician').map((t) => (
              <option key={t.id} value={t.fullName}>{t.fullName}</option>
            ))}
          </Select>
        </Field>

        <PhotoPicker
          label="Observation / Issue Photo (replace or remove)"
          value={photoState}
          onChange={(next) =>
            setPhotoState(next ? { mode: 'new', file: next } : { mode: 'removed' })
          }
        />

        <label className="flex items-center gap-2 text-xs text-slate-300 select-none cursor-pointer">
          <input
            type="checkbox"
            checked={form.essential}
            onChange={(e) => set('essential', e.target.checked)}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-rose-500"
          />
          Mark as Essential
        </label>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !form.description.trim()} className="flex-1">
            <Save size={15} />
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={saving || !form.description.trim()}
            onClick={() => save(true)}
            className="flex-1"
          >
            <Send size={15} /> Save &amp; Reshare Issue
          </Button>
        </div>
      </form>
      )}
    </Modal>
  );
}

// Technician submits finished work — moves the ticket to Pending Verification
// (NOT closed). Photo optional, notes recommended.
export function SubmitWorkModal({ issue, onClose }) {
  const { submitWorkDone } = useApp();
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await submitWorkDone(issue.id, { notes, resolvedPhoto: photo?.blob || null });
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not submit the work. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Submit Work Done — ${issue.id}`}
      subtitle="Goes to Pending Verification — a Supervisor / Head must verify before closing"
      maxWidth="max-w-md"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Work Done Notes">
          <Textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What was done to fix this issue…"
          />
        </Field>
        <PhotoPicker label="Completion Photo" value={photo} onChange={setPhoto} />
        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" variant="success" disabled={saving} className="flex-1">
            <CheckCircle2 size={15} /> {saving ? 'Submitting…' : 'Submit for Verification'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Supervisor / Head: verify & close, or reassign follow-up work to another
// technician (records everything in the work history log).
export function VerifyCloseModal({ issue, technicians, onClose }) {
  const { verifyAndClose } = useApp();
  const [notes, setNotes] = useState(issue.resolutionNotes || '');
  const [followUpTech, setFollowUpTech] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [lightbox, setLightbox] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await verifyAndClose(issue.id, { notes, followUpTech });
      onClose();
    } catch {
      setError('Could not save the verification. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Verify — ${issue.id}`}
      subtitle="Close the ticket, or reassign follow-up work to another technician"
      maxWidth="max-w-md"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg bg-slate-800/50 px-3 py-2 text-xs text-slate-300">
          {issue.building} · {issue.location}
          {issue.subLocation ? ` (${issue.subLocation})` : ''} · {issue.scope}
        </div>

        {/* Before vs After photo comparison */}
        {(issue.issuePhotoUrl || issue.resolvedPhotoUrl || issue.closedPhotoUrl || issue.closedPhoto) && (
          <div className="grid grid-cols-2 gap-3">
            <figure className="space-y-1">
              {issue.issuePhotoUrl ? (
                <button type="button" onClick={() => setLightbox({ photo: issue.issuePhotoUrl, title: `${issue.id} · Initial / Before Photo` })} className="block w-full group">
                  <img src={issue.issuePhotoUrl} alt={`Before photo for ${issue.id}`} className="h-36 w-full rounded-lg object-cover border border-slate-700 group-hover:border-sky-400 transition" />
                </button>
              ) : (
                <div className="flex h-36 w-full items-center justify-center rounded-lg border border-dashed border-slate-700 text-[11px] text-slate-500">No initial photo</div>
              )}
              <figcaption className="text-[11px] text-slate-400">Initial / Before Photo</figcaption>
            </figure>
            <figure className="space-y-1">
              {(issue.resolvedPhotoUrl || issue.closedPhotoUrl || issue.closedPhoto) ? (
                <button type="button" onClick={() => setLightbox({ photo: issue.resolvedPhotoUrl || issue.closedPhotoUrl || issue.closedPhoto, title: `${issue.id} · Closed / After Photo` })} className="block w-full group">
                  <img src={issue.resolvedPhotoUrl || issue.closedPhotoUrl || issue.closedPhoto} alt={`After photo for ${issue.id}`} className="h-36 w-full rounded-lg object-cover border border-emerald-500/50 group-hover:border-emerald-300 transition" />
                </button>
              ) : (
                <div className="flex h-36 w-full items-center justify-center rounded-lg border border-dashed border-slate-700 text-[11px] text-slate-500">No completion photo</div>
              )}
              <figcaption className="text-[11px] text-emerald-300">Closed / After Photo</figcaption>
            </figure>
          </div>
        )}
        <PhotoLightbox photo={lightbox?.photo} title={lightbox?.title} onClose={() => setLightbox(null)} />

        <Field label="Verification Notes">
          <Textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Verify the work done…"
          />
        </Field>
        <Field
          label="Reassign / Add Follow-up Work"
          hint="Leave empty to close. Pick a technician to reopen the ticket under them."
        >
          <Select value={followUpTech} onChange={(e) => setFollowUpTech(e.target.value)}>
            <option value="">— Close ticket (no follow-up) —</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.fullName}>
                {t.fullName}
              </option>
            ))}
          </Select>
        </Field>
        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            variant={followUpTech ? 'secondary' : 'success'}
            disabled={saving}
            className="flex-1"
          >
            {followUpTech ? <UserPlus size={15} /> : <CheckCircle2 size={15} />}
            {saving ? 'Saving…' : followUpTech ? 'Reassign & Continue' : 'Verify & Close'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Read-only work history log for one ticket.
export function WorkHistoryPanel({ ticketId, onClose }) {
  const { getWorkHistory } = useApp();
  const [entries, setEntries] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        setEntries(await getWorkHistory(ticketId));
      } catch {
        setEntries([]);
      }
    })();
  }, [ticketId]);

  return (
    <Modal open onClose={onClose} title={`Work History — ${ticketId}`} maxWidth="max-w-md">
      {entries === null ? (
        <p className="text-sm text-slate-400 animate-pulse py-6 text-center">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No history recorded yet.</p>
      ) : (
        <ul className="space-y-2 max-h-[60vh] overflow-y-auto">
          {entries.map((h) => (
            <li key={h.id} className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-sky-300">{h.action}</span>
                <span className="text-[10px] text-slate-500">{formatDateTime(h.createdAt)}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {h.actor}
                {h.actorRole ? ` · ${h.actorRole}` : ''}
                {h.assignedTo ? ` → ${h.assignedTo}` : ''}
              </p>
              {h.notes && <p className="text-xs text-slate-300 mt-1">{h.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-1.5 mt-3 text-[11px] text-slate-500">
        <History size={12} /> All assignments, reassignments and notes are logged.
      </div>
    </Modal>
  );
}
