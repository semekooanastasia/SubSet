'use client';

// Paroles maiņa. Prasības un to ķeksīši ir tādi paši kā reģistrācijā (S-02R),
// lai lietotājs divās vietās neredzētu divus dažādus noteikumus.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TopBar from '../../../../components/ui/TopBar.js';
import Icon from '../../../../components/ui/Icon.js';
import { changePassword } from '../../../../lib/api/auth.js';
import { toApiError } from '../../../../lib/api/errors.js';
import { getUser, getToken, saveSession } from '../../../../lib/session.js';
import { passwordChecks, passwordProblem } from '../../../../lib/domain/password.js';

export default function ParolePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  // Profils ir lokālajā atmiņā, tāpēc to drīkst lasīt tikai pēc montāžas.
  useEffect(() => { setUser(getUser()); }, []);

  const needsCurrent = user?.hasPassword === true;
  const checks = passwordChecks(next);
  const problem = passwordProblem({ current, next }, { needsCurrent });

  async function submit(event) {
    event.preventDefault();
    if (problem) { setError({ message: problem }); return; }
    setBusy(true);
    setError(null);
    try {
      const result = await changePassword(current, next);
      saveSession(getToken(), result?.user || { ...user, hasPassword: true });
      setDone(true);
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <>
        <TopBar title={needsCurrent ? 'Password changed' : 'Password set'} back />
        <div className="content">
          <div className="done-card">
            <Icon name="check-circle" size={48} className="done-mark" />
            <h2>{needsCurrent ? 'Your password has been changed' : 'Your password is set'}</h2>
            <p>It is saved to your SubSet account.</p>
          </div>
          <button type="button" className="btn btn-primary btn-block" onClick={() => router.push('/iestatijumi')}>
            Back to settings
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar title={needsCurrent ? 'Change password' : 'Set password'} back />

      <div className="content">
        <form className="auth-form plain" onSubmit={submit}>
          <p className="stats-sub">{user?.email || ''}</p>

          {needsCurrent && (
            <div className="field">
              <label className="label" htmlFor="current">Current password</label>
              <input
                id="current"
                className={`input ${error?.code === 'AUTH-03' ? 'invalid' : ''}`.trim()}
                type="password"
                autoComplete="current-password"
                placeholder="Your current password"
                value={current}
                onChange={(event) => { setCurrent(event.target.value); setError(null); }}
              />
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="next">New password</label>
            <div className="input-suffix">
              <input
                id="next"
                className="input"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 10 characters"
                value={next}
                onChange={(event) => { setNext(event.target.value); setError(null); }}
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
          </div>

          {error && (
            <p className="error">
              {error.message}{error.code ? ` (code: ${error.code})` : ''}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy || !!problem}>
            {busy ? 'Saving…' : (needsCurrent ? 'Change password' : 'Set password')}
          </button>
        </form>
      </div>
    </>
  );
}
