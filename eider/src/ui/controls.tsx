import { X } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset class="segmented">
      <legend class="sr">{label}</legend>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ComponentChildren }) {
  return (
    <div class="field">
      <label>
        <span class="field-label">{label}</span>
        {children}
      </label>
      {hint && !error && <p class="hint">{hint}</p>}
      {error && <p class="error" role="alert">{error}</p>}
    </div>
  );
}

export function Stepper({ label, value, min = 0, max = 9999, step = 1, format = String, onChange }: {
  label: string; value: number; min?: number; max?: number; step?: number; format?: (n: number) => string; onChange: (n: number) => void;
}) {
  return (
    <div class="stepper" role="group" aria-label={label}>
      <button type="button" class="btn-round" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <output aria-live="polite">{format(value)}</output>
      <button type="button" class="btn-round" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="switch">
      <span><span class="switch-label">{label}</span>{hint && <span class="hint">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
    </label>
  );
}

/** A dialog that rises from the bottom on a phone and sits in the middle on larger screens. */
export function Sheet({ title, onClose, children, guard = false }: {
  title: string; onClose: () => void; children: ComponentChildren; /** Don't close on a stray tap outside. */ guard?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref} class="sheet" aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (!guard && e.target === ref.current) onClose(); }}
    >
      <div class="sheet-body">
        <header class="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" class="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, body, action, onConfirm, onClose }: {
  title: string; body: string; action: string; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p class="prose">{body}</p>
      <div class="actions">
        <button type="button" class="btn" onClick={onClose}>Cancel</button>
        <button type="button" class="btn btn-danger" onClick={() => { onConfirm(); onClose(); }}>{action}</button>
      </div>
    </Sheet>
  );
}

// Toasts

interface Toast { id: number; text: string; undo?: () => void }
let show: ((t: Toast | null) => void) | null = null;
let count = 0;
export const toast = (text: string, undo?: () => void) => show?.({ id: ++count, text, undo });

export function Toaster() {
  const [t, set] = useState<Toast | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { show = set; return () => { show = null; }; }, []);
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => set(null), t.undo ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div class="toaster" role="status" ref={ref}>
      {t && (
        <div class="toast" key={t.id}>
          <span>{t.text}</span>
          {t.undo && <button type="button" onClick={() => { t.undo!(); set(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}
