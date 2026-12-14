import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal, Field, Input, Textarea, Select, Button } from '@/components/ui/Primitives';
import { PhotoPicker } from '@/components/ui/PhotoPicker';
import { useApp } from '@/context/AppContext';

export function ResolveModal({ issue, onClose }) {
  const { lists, resolveIssue, currentUser } = useApp();
  const [form, setForm] = useState({
    resolvedByOwner: issue?.assignedOwner || currentUser?.team || '',
    resolvedByStaff: currentUser?.fullName || '',
    resolutionNotes: '',
  });
  const [resolvedPhoto, setResolvedPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!issue) return;
    setForm({
      resolvedByOwner: issue.assignedOwner || currentUser?.team || '',
      resolvedByStaff: currentUser?.fullName || '',
      resolutionNotes: '',
    });
    setResolvedPhoto(null);
  }, [issue?.id]);

  if (!issue) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.resolvedByOwner) return;
    setSaving(true);
    setSaveError('');
    try {
      await resolveIssue(issue.id, {
        ...form,
        ...(resolvedPhoto?.base64 ? { closedPhoto: resolvedPhoto.base64 } : {}),
        resolvedPhoto: resolvedPhoto?.blob || null,
      });
      onClose();
    } catch {
      setSaveError('The resolution could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!issue}
      onClose={onClose}
      title={`Resolve ${issue.id}`}
      subtitle="Record who fixed it and how"
      maxWidth="max-w-md"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg bg-slate-800/50 px-3 py-2 text-xs text-slate-300">
          {issue.building} · {issue.location}
          {issue.subLocation ? ` (${issue.subLocation})` : ''} · {issue.scope}
        </div>

        <Field
          label="Resolved By Owner Team"
          hint="Defaults to the assigned team — change if a different team fixed it"
          required
        >
          <Select
            value={form.resolvedByOwner}
            onChange={(e) => set('resolvedByOwner', e.target.value)}
          >
            <option value="">Select team</option>
            {lists.owners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Resolved By Staff Name">
          <Input
            value={form.resolvedByStaff}
            onChange={(e) => set('resolvedByStaff', e.target.value)}
            placeholder="Name of the person who fixed it"
          />
        </Field>

        <Field label="Resolution Notes">
          <Textarea
            rows={3}
            value={form.resolutionNotes}
            onChange={(e) => set('resolutionNotes', e.target.value)}
            placeholder="What was done to resolve the issue…"
          />
        </Field>

        <PhotoPicker
          label="Closed / After Photo"
          value={resolvedPhoto}
          onChange={setResolvedPhoto}
        />

        {saveError && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {saveError}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            variant="success"
            disabled={!form.resolvedByOwner || saving}
            className="flex-1"
          >
            <CheckCircle2 size={15} /> {saving ? 'Saving…' : 'Mark Resolved'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
