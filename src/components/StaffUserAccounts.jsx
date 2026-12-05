import { useState } from 'react';
import { Plus, Trash2, Pencil, UserCog } from 'lucide-react';
import { Modal, Field, Input, Select, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';
import { STAFF_TEAMS, STAFF_ROLES, MANAGER_ROLES } from '@/services/adminService';

const emptyForm = {
  fullName: '',
  email: '',
  passwordPin: '1234',
  team: 'Operations',
  role: 'Technician',
  active: true,
};

export function StaffUserAccounts() {
  const { staffAccounts, createStaffAccount, updateStaffAccount, deleteStaffAccount } = useApp();
  const [modal, setModal] = useState(null); // null | 'new' | account object
  const [error, setError] = useState('');

  const submit = async (form) => {
    setError('');
    try {
      if (modal === 'new') {
        await createStaffAccount(form);
      } else if (modal) {
        await updateStaffAccount(modal.id, form);
      }
      setModal(null);
    } catch {
      setError('Could not save the account. Is the email already used?');
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <UserCog size={16} className="text-sky-400" /> Staff User Accounts
        </h3>
        <Button variant="primary" size="sm" onClick={() => setModal('new')}>
          <Plus size={14} /> Add Account
        </Button>
      </div>

      {staffAccounts.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={UserCog}
            title="No staff accounts yet"
            subtitle="Add Outlook or Gmail accounts so staff can sign in with Email + Password/PIN."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">Full Name</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Team / Owner</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {staffAccounts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-200">{a.fullName}</td>
                  <td className="px-3 py-2 text-slate-300">{a.email}</td>
                  <td className="px-3 py-2 text-slate-300">{a.team}</td>
                  <td className="px-3 py-2">
                    <Badge
                      className={
                        a.role === 'Head'
                          ? 'bg-violet-500/15 text-violet-300 border-violet-500/40'
                          : a.role === 'Supervisor'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      }
                    >
                      {a.role}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
                    <Badge
                      className={
                        a.active
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-600/20 text-slate-400 border-slate-600/50'
                      }
                    >
                      {a.active ? 'Active' : 'Deactivated'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setModal(a)}
                        className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Reset ${a.fullName}'s password/PIN to 1234? They must change it after signing in.`)) {
                            updateStaffAccount(a.id, { passwordPin: '1234' });
                          }
                        }}
                        className="px-2 py-1 rounded text-[11px] text-amber-300 hover:bg-amber-500/10"
                        title="One-click reset to 1234"
                      >
                        Reset PIN
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Deactivate or delete ${a.fullName}?`)) {
                            if (a.active) {
                              updateStaffAccount(a.id, { active: false });
                            } else if (confirm(`Permanently delete ${a.fullName}?`)) {
                              deleteStaffAccount(a.id);
                            }
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                        title={a.active ? 'Deactivate' : 'Delete'}
                      >
                        {a.active ? <Trash2 size={13} /> : <Pencil size={13} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <StaffModal
          open
          initial={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSubmit={submit}
          error={error}
        />
      )}
    </div>
  );
}

function StaffModal({ open, initial, onClose, onSubmit, error }) {
  const [form, setForm] = useState(
    initial
      ? {
          fullName: initial.fullName,
          email: initial.email,
          passwordPin: initial.passwordPin,
          team: initial.team,
          role: initial.role,
          active: initial.active,
        }
      : { ...emptyForm, passwordPin: '' }
  );
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.fullName.trim() && form.email.trim() && form.passwordPin.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Staff Account' : 'Add Staff Account'}
      subtitle="Corporate sign-in for @lcsc.qa / @circuitlosail.com staff"
      maxWidth="max-w-md"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(form);
        }}
        className="space-y-3"
      >
        <Field label="Full Name" required>
          <Input value={form.fullName} onChange={(e) => set('fullName', e.target.value)} />
        </Field>
        <Field label="Email Address" required hint="Corporate: @lcsc.qa or @circuitlosail.com">
          <Input
            type="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="name@lcsc.qa"
            autoCapitalize="none"
          />
        </Field>
        <Field label="Password / PIN" required hint="Default 1234 — staff can change after sign-in">
          <Input
            value={form.passwordPin}
            onChange={(e) => set('passwordPin', e.target.value)}
            placeholder="Set a password or PIN"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Team / Owner" required>
            <Select value={form.team} onChange={(e) => set('team', e.target.value)}>
              {STAFF_TEAMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Role" required>
            <Select value={form.role} onChange={(e) => set('role', e.target.value)}>
              {STAFF_ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => set('active', e.target.checked)}
            className="accent-sky-500"
          />
          Active (allowed to sign in)
        </label>
        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={!valid} className="flex-1">
            <Plus size={15} /> {initial ? 'Save' : 'Add Account'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
