import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg', backdrop = 'bg-slate-950/70', disableBackdropClose = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div
        className={`absolute inset-0 ${backdrop} backdrop-blur-sm animate-[fadeIn_.15s_ease]`}
        onClick={disableBackdropClose ? undefined : onClose}
      />
      <div
        className={`relative w-full ${maxWidth} max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl animate-[slideUp_.2s_ease]`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-900/95 backdrop-blur">
          <div>
            <h3 className="text-base font-semibold text-slate-100">{title}</h3>
            {subtitle && (
              <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, required, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-300 mb-1">
        {label}
        {required && <span className="text-rose-400"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

const inputBase =
  'w-full rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500 transition';

export function Input(props) {
  return <input {...props} className={`${inputBase} ${props.className || ''}`} />;
}

export function Textarea(props) {
  return (
    <textarea {...props} className={`${inputBase} ${props.className || ''}`} />
  );
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={`${inputBase} ${props.className || ''}`}>
      {children}
    </select>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  const variants = {
    primary:
      'bg-sky-500 hover:bg-sky-400 text-white border border-sky-400/50 shadow-lg shadow-sky-500/20',
    secondary:
      'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700',
    ghost:
      'bg-transparent hover:bg-slate-800 text-slate-300 border border-transparent',
    danger:
      'bg-rose-500/90 hover:bg-rose-500 text-white border border-rose-400/40',
    success:
      'bg-emerald-500 hover:bg-emerald-400 text-white border border-emerald-400/40',
    whatsapp:
      'bg-green-600 hover:bg-green-500 text-white border border-green-500/40',
    email:
      'bg-blue-600 hover:bg-blue-500 text-white border border-blue-500/40',
    outline:
      'bg-transparent hover:bg-slate-800 text-slate-200 border border-slate-600',
    accent:
      'bg-violet-600 hover:bg-violet-500 text-white border border-violet-500/40',
  };
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5',
    md: 'text-sm px-3.5 py-2 gap-2',
    lg: 'text-sm px-5 py-2.5 gap-2',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && (
        <div className="mb-3 p-3 rounded-2xl bg-slate-800/60 text-slate-500">
          <Icon size={28} />
        </div>
      )}
      <p className="text-sm font-medium text-slate-300">{title}</p>
      {subtitle && <p className="text-xs text-slate-500 mt-1 max-w-xs">{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
