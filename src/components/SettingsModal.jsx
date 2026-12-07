import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Settings as SettingsIcon, Save, RotateCcw, Eye, EyeOff, MailCheck } from 'lucide-react';
import { Modal, Field, Input, Button } from '@/components/ui/Primitives';
import { StaffUserAccounts } from '@/components/StaffUserAccounts';
import { useApp } from '@/context/AppContext';
import { DEFAULT_AUTO_EMAIL_RECIPIENTS } from '@/types';

export function SettingsModal({ open, onClose }) {
  const { settings, updateSettings, resetMasterLists, isManager } = useApp();
  const [pin, setPin] = useState(settings.staffPin);
  const [showPin, setShowPin] = useState(false);
  const [saved, setSaved] = useState(false);
  const [autoEmails, setAutoEmails] = useState(
    settings.autoEmails || {
      enabled: false,
      recipients: [...DEFAULT_AUTO_EMAIL_RECIPIENTS],
    }
  );
  const [emailSaved, setEmailSaved] = useState(false);

  if (!open) return null;

  const save = async (e) => {
    e.preventDefault();
    await updateSettings({ staffPin: pin.trim() || '1234' });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const saveAutoEmails = async (next) => {
    setAutoEmails(next);
    await updateSettings({ autoEmails: next });
    setEmailSaved(true);
    setTimeout(() => setEmailSaved(false), 1500);
  };

  const resetLists = async () => {
    if (
      confirm(
        'Reset all backend lists (Building, Floor, Location, Scope, Owner, Root Cause) to factory defaults? Custom items you added will be removed.'
      )
    ) {
      await resetMasterLists();
    }
  };

  return createPortal(
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      subtitle="Security, notifications & master list management"
      maxWidth="max-w-lg"
    >
      <div className="max-h-[75vh] overflow-y-auto pr-1 space-y-4">
        {isManager && (
          <>
            <form onSubmit={save} className="space-y-4">
              <div className="flex items-center gap-2 text-sky-400 text-sm font-medium">
                <SettingsIcon size={16} /> Security
              </div>
              <Field
                label="Staff / Admin PIN"
                hint="Used to log in as authorized staff. Default is 1234."
                required
              >
                <div className="relative">
                  <Input
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="pr-10 tracking-widest"
                    inputMode="numeric"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </Field>

              <Button type="submit" className="w-full">
                <Save size={16} /> {saved ? 'Saved!' : 'Save PIN'}
              </Button>
            </form>

            <div className="my-4 border-t border-slate-800" />

            {/* master auto-email switch + distribution list */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium">
                <MailCheck size={16} /> Automatic Emails
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/40 px-3.5 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoEmails.enabled}
                  onChange={(e) => saveAutoEmails({ ...autoEmails, enabled: e.target.checked })}
                  className="h-4 w-4 mt-0.5 accent-emerald-500 shrink-0"
                />
                <div>
                  <span className="text-sm text-slate-200 font-medium">
                    Enable Automatic Emails
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Issue registration &amp; assignment, upcoming event tasks, PPM due
                    reminders, low-stock alerts — with the issue photo linked.
                  </p>
                </div>
              </label>
              <Field label="Distribution List" hint="OHD / Operations + Head recipients">
                <div className="flex flex-wrap gap-1.5">
                  {(autoEmails.recipients || []).map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 break-all"
                    >
                      {r}
                      <button
                        type="button"
                        onClick={() =>
                          saveAutoEmails({
                            ...autoEmails,
                            recipients: autoEmails.recipients.filter((x) => x !== r),
                          })
                        }
                        className="text-slate-500 hover:text-rose-400 ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <AddRecipient
                  onAdd={(email) =>
                    email &&
                    saveAutoEmails({
                      ...autoEmails,
                      recipients: Array.from(new Set([...(autoEmails.recipients || []), email])),
                    })
                  }
                />
              </Field>
              {emailSaved && (
                <p className="text-xs text-emerald-400">Email settings saved.</p>
              )}
            </div>

            <div className="my-4 border-t border-slate-800" />
          </>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-amber-400 text-sm font-medium">
            <RotateCcw size={16} /> Data Management
          </div>
          <p className="text-xs text-slate-400">
            Reset all backend lists to the original Lusail International Circuit
            master data. This does not affect registered issues.
          </p>
          <Button variant="outline" onClick={resetLists} className="w-full">
            <RotateCcw size={15} /> Reset Backend Lists to Defaults
          </Button>
        </div>
      </div>
    </Modal>,
    document.body
  );
}

function AddRecipient({ onAdd }) {
  const [value, setValue] = useState('');
  return (
    <div className="flex gap-2 mt-2">
      <Input
        type="email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="add recipient@email.com"
        className="text-xs py-1.5"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          onAdd(value.trim().toLowerCase());
          setValue('');
        }}
      >
        Add
      </Button>
    </div>
  );
}

// Re-exported here so BackendLists composes the staff manager with roles.
export { StaffUserAccounts as StaffAccountsPanel };
