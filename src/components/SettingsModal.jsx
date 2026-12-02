import { useState } from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { Modal, Field, Input, Button } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';

export function SettingsModal({ open, onClose }) {
  const { settings, updateSettings, resetMasterLists } = useApp();
  const [pin, setPin] = useState(settings.staffPin);
  const [showPin, setShowPin] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    await updateSettings({ staffPin: pin.trim() || '1234' });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      subtitle="App configuration & master list management"
    >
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

      <div className="my-5 border-t border-slate-800" />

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
    </Modal>
  );
}
