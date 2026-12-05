import { useEffect, useState } from 'react';
import { CheckCircle2, UserPlus, History } from 'lucide-react';
import { Modal, Field, Input, Textarea, Select, Button } from '@/components/ui/Primitives';
import { PhotoPicker } from '@/components/ui/PhotoPicker';
import { useApp } from '@/context/AppContext';
import { formatDateTime } from '@/utils/format';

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
    } catch {
      setError('Could not submit the work. Please try again.');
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
