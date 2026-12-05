import { useState } from 'react';
import { Lock, Mail, ShieldCheck, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Modal, Field, Input, Button } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';

// Azure AD login endpoint (static web app easy-auth convention).
const AZURE_LOGIN_PATH = '/.auth/login/aad';

function MicrosoftIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export function LoginModal({ open, onClose }) {
  const { login, loginWithEmail } = useApp();
  const [mode, setMode] = useState('pin'); // 'pin' | 'email'
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const ok =
      mode === 'pin'
        ? await login(pin.trim())
        : await loginWithEmail(email, password.trim());
    if (ok) {
      setPin('');
      setPassword('');
      onClose();
    } else if (mode === 'pin') {
      setError('Incorrect PIN. Please try again.');
    } else {
      setError('No active account matches that email and password/PIN.');
    }
  };

  const ssoLogin = () => {
    // Azure App Service easy-auth: the redirect back lands on the app with an
    // auth cookie / token the app can pick up.
    window.location.href = AZURE_LOGIN_PATH;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Staff / Admin Login"
      subtitle="Corporate accounts: @lcsc.qa and @circuitlosail.com"
      maxWidth="max-w-sm"
      backdrop="bg-black/75"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex justify-center">
          <div className="p-3 rounded-2xl bg-sky-500/10 text-sky-400 border border-sky-500/30">
            <ShieldCheck size={28} />
          </div>
        </div>

        {/* Azure corporate SSO */}
        <button
          type="button"
          onClick={ssoLogin}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-4 py-2.5 text-sm font-medium transition active:scale-[.98] shadow-lg"
        >
          <MicrosoftIcon size={16} /> Sign in with Microsoft (Corporate SSO)
        </button>

        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex-1 border-t border-slate-800" /> or sign in with
          credentials <span className="flex-1 border-t border-slate-800" />
        </div>

        {/* sign-in mode switch */}
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-700 bg-slate-900/70 p-1">
          <button
            type="button"
            onClick={() => { setMode('pin'); setError(''); }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === 'pin' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock size={12} className="inline mr-1 -mt-0.5" /> Master PIN
          </button>
          <button
            type="button"
            onClick={() => { setMode('email'); setError(''); }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === 'email' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail size={12} className="inline mr-1 -mt-0.5" /> Staff Email
          </button>
        </div>

        {mode === 'pin' ? (
          <Field label="Master Admin PIN" required>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input
                type={show ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter PIN"
                autoFocus
                className="pl-9 pr-10 tracking-widest"
                inputMode="numeric"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                aria-label={show ? 'Hide PIN' : 'Show PIN'}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>
        ) : (
          <>
            <Field label="Email Address" required hint="Corporate: @lcsc.qa or @circuitlosail.com">
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@lcsc.qa"
                  className="pl-9"
                  autoCapitalize="none"
                />
              </div>
            </Field>
            <Field label="Password / PIN" required>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your staff password or PIN"
                  className="pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
          </>
        )}

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full">
          <ShieldCheck size={16} /> Sign In
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onClose}
        >
          Continue as Guest (View Only)
        </Button>
        {mode === 'pin' && (
          <p className="text-center text-[11px] text-slate-500">
            Default PIN is 1234 — change it in Settings after login.
          </p>
        )}
        {mode === 'email' && (
          <p className="flex items-start gap-1.5 text-center text-[11px] text-slate-500 justify-center">
            <KeyRound size={12} className="shrink-0 mt-0.5" />
            <span>
              Forgot Password / PIN? Request an instant reset from a Supervisor /
              Head, or use Microsoft 365 SSO above.
            </span>
          </p>
        )}
      </form>
    </Modal>
  );
}
