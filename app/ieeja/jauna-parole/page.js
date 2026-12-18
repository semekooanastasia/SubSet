'use client';

// S-02P: jaunā parole pēc atjaunošanas saites.
// Marķieris nāk no adreses. Pēc saglabāšanas serveris atdod sesiju, tāpēc
// cilvēkam nav jāieiet vēlreiz — viņš uzreiz nonāk sākuma ekrānā.
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { confirmReset } from '../../../lib/api/auth.js';
import { saveSession } from '../../../lib/session.js';
import { toApiError } from '../../../lib/api/errors.js';
import { passwordChecks, passwordOk } from '../../../lib/domain/password.js';
import Icon from '../../../components/ui/Icon.js';
import AuthShell from '../AuthShell.js';

function JaunaParoleForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') || '';
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const checks = passwordChecks(password);
  // Atkārtotā lauka te nav: blakus ir "Show", ar ko paroli var pārlasīt, un
  // pārrakstīt to otrreiz nozīmē to pašu darbu divas reizes. Tā dara lielākā
  // daļa lietotņu, ko skatījāmies.
  const ready = passwordOk(password);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token: session, user } = await confirmReset(token, password);
      saveSession(session, user);
      router.replace('/sakums');
    } catch (caught) {
      setError(toApiError(caught));
      setBusy(false);
    }
  }

  // Bez marķiera ekrānam nav jēgas: tas nozīmē, ka saite ir nepilnīga.
  if (!token) {
    return (
      <AuthShell>
        <h1 className="welcome-title">This link is incomplete</h1>
        <p className="welcome-lead">Ask for a new reset link and open it in full.</p>
        <Link className="btn btn-block welcome-submit" href="/ieeja">Back to sign in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell onSubmit={submit}>
      <h1 className="welcome-title">Set a new password</h1>
      <p className="welcome-lead">Choose a password you don’t use anywhere else.</p>

      <label className="label" htmlFor="password">New password</label>
      <div className="input-suffix">
        <input
          id="password"
          className="input"
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="At least 10 characters"
          value={password}
          onChange={(event) => { setPassword(event.target.value); setError(null); }}
          required
        />
        <button
          type="button"
          className="input-action"
          onClick={() => setShow(!show)}
          aria-label={show ? 'Hide password' : 'Show password'}
        >{show ? 'Hide' : 'Show'}</button>
      </div>

      <p className="req-lead">Your password must meet all the requirements.</p>
      <ul className="req-list">
        {checks.map((check) => (
          <li key={check.id} className={check.ok ? 'is-ok' : ''}>
            {check.ok
              ? <Icon name="check-circle" size={18} />
              : <span className="req-ring" aria-hidden="true" />}
            {check.label}
          </li>
        ))}
      </ul>

      {error && (
        <>
          <p className="error">{error.message} (code: {error.code})</p>
          {error.code === 'AUTH-07' && (
            <Link className="btn-link welcome-alt" href="/ieeja">Back to sign in</Link>
          )}
        </>
      )}

      <button
        type="submit"
        className="btn btn-block welcome-submit"
        disabled={busy || !ready}
      >{busy ? 'Saving…' : 'Save and sign in'}</button>
    </AuthShell>
  );
}

export default function JaunaParolePage() {
  return (
    <Suspense fallback={
      <AuthShell><p className="welcome-lead">Loading…</p></AuthShell>
    }>
      <JaunaParoleForm />
    </Suspense>
  );
}
