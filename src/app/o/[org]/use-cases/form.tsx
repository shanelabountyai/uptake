'use client';
import { useState, useTransition } from 'react';

/**
 * The template's ActionForm, except that a refusal keeps what the person typed (D-076). React resets a form whose
 * `action` is a function after every submit, refusals included, so a refused check-in lost its note. Here the form
 * submits through onSubmit and is cleared only on success. The submit button's name and value ride along.
 */
export function UptakeForm({ action, children }: { action: (form: FormData) => Promise<unknown>; children: React.ReactNode }) {
  const [state, setState] = useState<unknown>(null);
  const [pending, start] = useTransition();
  const error = state && typeof state === 'object' && 'error' in state ? String(state.error) : null;
  const notice = state && typeof state === 'object' && 'notice' in state ? String(state.notice) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        start(async () => {
          const r = await action(data);
          setState(r);
          if (!(r && typeof r === 'object' && 'error' in r)) form.reset();
        });
      }}
    >
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <fieldset disabled={pending} style={{ border: 0, margin: 0, padding: 0 }}>
        {children}
      </fieldset>
    </form>
  );
}
