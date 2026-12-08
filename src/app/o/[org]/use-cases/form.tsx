'use client';
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition } from 'react';
import { fieldsFor } from '@/lib/uptake-server/fields';

/** The value of the button that submitted ('' for an unnamed one) while a save is in flight, else null. */
const Saving = createContext<string | null>(null);

export function Submit({ children, name, value }: { children: React.ReactNode; name?: string; value?: string }) {
  const saving = useContext(Saving);
  return (
    <button type="submit" name={name} value={value} aria-disabled={saving !== null || undefined}>
      {saving === (value ?? '') ? 'Saving…' : children}
    </button>
  );
}

/**
 * The template's ActionForm, except that a refusal keeps what the person typed (D-076). React resets a form whose
 * `action` is a function after every submit, refusals included, so a refused check-in lost its note. Here the form
 * submits through onSubmit and is cleared only on success. The submit button's name and value ride along.
 * `action` is passed as well (D-082): before hydration the browser posts the form to the server action instead of
 * doing a plain GET that drops the write. Once hydrated, onSubmit's preventDefault means React does not also run it.
 * Nothing is disabled while pending, because disabling the focused button drops focus to <body> (D-098); a second
 * submit is ignored instead. A caller keeps the form mounted after its controls go, so the notice has somewhere to be.
 */
export function UptakeForm({ action, children }: { action: (form: FormData) => Promise<unknown>; children: React.ReactNode }) {
  const [state, setState] = useState<unknown>(null);
  const [pending, start] = useTransition();
  const [submitter, setSubmitter] = useState('');
  const busy = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const errorId = useId();
  const error = state && typeof state === 'object' && 'error' in state ? String(state.error) : null;
  const notice = state && typeof state === 'object' && 'notice' in state ? String(state.notice) : null;

  useEffect(() => {
    if (pending) return;
    const form = formRef.current!;
    const bad = error ? fieldsFor(error) : [];
    for (const el of form.querySelectorAll<HTMLElement>('input:not([type=hidden]), select, textarea')) {
      const invalid = bad.includes(el.getAttribute('name') ?? '');
      if (invalid) {
        el.setAttribute('aria-invalid', 'true');
        el.setAttribute('aria-describedby', errorId);
      } else {
        el.removeAttribute('aria-invalid');
        el.removeAttribute('aria-describedby');
      }
    }
    if (error) alertRef.current?.focus();
    // Only when the used control is gone: never pull focus from somewhere the person has moved to.
    else if (notice && (!document.activeElement || document.activeElement === document.body)) noticeRef.current?.focus();
  }, [state, pending, error, notice, errorId]);

  return (
    <form
      ref={formRef}
      action={action as (f: FormData) => Promise<void>} // the return value is unused on this path
      onSubmit={(e) => {
        e.preventDefault();
        if (busy.current) return;
        busy.current = true;
        const form = e.currentTarget;
        const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const data = new FormData(form, button);
        setSubmitter(button?.value ?? '');
        setState(null);
        start(async () => {
          try {
            const r = await action(data);
            setState(r);
            if (!(r && typeof r === 'object' && 'error' in r)) form.reset();
          } finally {
            busy.current = false;
          }
        });
      }}
    >
      {error && <p role="alert" id={errorId} ref={alertRef} tabIndex={-1}>{error.split(/(\([A-Z_]+\))/).map((part, i) => (i % 2 ? <small key={i}>{part}</small> : part))}</p>}
      <p role="status" ref={noticeRef} tabIndex={-1}>{notice}</p>
      <Saving.Provider value={pending ? submitter : null}>{children}</Saving.Provider>
    </form>
  );
}
