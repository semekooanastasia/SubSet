'use client';

// S-01 → S-02 / S-02R: vispirms e-pasts, tad parole.
// Otrais solis ir atkarīgs no tā, vai konts jau pastāv: esošam kontam paroli
// prasa (S-02), jaunam — lūdz izveidot pēc tām pašām prasībām kā iestatījumos
// (S-02R). Tāpēc parole tiek tiešām pārbaudīta, nevis tikai uzglabāta.
//
// Visiem soļiem ir viens un tas pats fons: zīmola gradients, divi loki pretējos
// stūros un sīkas gaismas drumslas. Agrāk tā izskatījās tikai pirmais ekrāns, un
// pēc "Continue" cilvēks pēkšņi nokļuva pavisam citā lietotnē.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  checkAccount, login, register, requestReset,
} from '../../lib/api/auth.js';
import { saveSession } from '../../lib/session.js';
import { toApiError } from '../../lib/api/errors.js';
import { passwordChecks, passwordOk } from '../../lib/domain/password.js';
import Icon from '../../components/ui/Icon.js';
import AuthShell from './AuthShell.js';

export default function IeejaPage() {
  const router = useRouter();
  const [step, setStep] = useState('email');  // email | signin | signup | forgot | sent
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Kas atnāca no servera pēc atjaunošanas pieprasījuma.
  const [sent, setSent] = useState(null);

  function back() {
    setStep('email');
    setSent(null);
    setPassword('');
    setName('');
    setShow(false);
    setError(null);
  }

  async function submitEmail(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { exists } = await checkAccount(email.trim());
      setStep(exists ? 'signin' : 'signup');
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token, user } = step === 'signup'
        ? await register(email.trim(), password, name.trim())
        : await login(email.trim(), password);
      saveSession(token, user);
      router.replace('/sakums');
    } catch (caught) {
      setError(toApiError(caught));
      setBusy(false);
    }
  }

  async function sendReset() {
    setBusy(true);
    setError(null);
    try {
      setSent(await requestReset(email.trim()));
      setStep('sent');
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  const checks = passwordChecks(password);
  const signupReady = Boolean(name.trim()) && passwordOk(password);

  // Pirmais solis: tikai e-pasts.
  if (step === 'email') {
    return (
      <AuthShell onSubmit={submitEmail}>
        <h1 className="welcome-title">What’s your email?</h1>
        <p className="welcome-lead">
          Sign in, or create an account if you don’t have one.
        </p>

        <label className="label" htmlFor="email">Email</label>
        <input
          id="email"
          className="input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="name@email.com"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setError(null); }}
          required
        />

        {error && <p className="error">{error.message} (code: {error.code})</p>}

        <button type="submit" className="btn btn-block welcome-submit" disabled={busy}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </AuthShell>
    );
  }

  // Aizmirsta parole. E-pasts jau ir zināms no pirmā soļa, tāpēc lauka te nav —
  // tāpat dara Lightyear. Pārējie paraugi lauku rāda tāpēc, ka nāk no ekrāna,
  // kur e-pasts nav ievadīts.
  if (step === 'forgot') {
    return (
      <AuthShell onBack={() => { setStep('signin'); setError(null); }}>
        <h1 className="welcome-title">Forgot your password?</h1>
        <p className="welcome-lead">
          We’ll send a link to <strong>{email}</strong> so you can set a new one.
        </p>

        {error && <p className="error">{error.message} (code: {error.code})</p>}

        <button
          type="button" className="btn btn-block welcome-submit"
          onClick={sendReset} disabled={busy}
        >{busy ? 'Sending…' : 'Send reset link'}</button>
        <button type="button" className="btn-link welcome-alt" onClick={back}>
          Back to sign in
        </button>
      </AuthShell>
    );
  }

  // Saite nosūtīta. Testa serveris pastu nesūta, tāpēc tas atdod devLink un šeit
  // parādās atsevišķa demonstrācijas rūtīte. Īsts serveris devLink neatdod, un
  // tad rūtītes nav.
  if (step === 'sent') {
    return (
      <AuthShell>
        <h1 className="welcome-title">Check your email</h1>
        <p className="welcome-lead">
          We sent a link to <strong>{email}</strong>.
          {sent?.expiresInMinutes
            ? ` It stops working in ${sent.expiresInMinutes} minutes.`
            : ''}
        </p>

        {sent?.devLink && (
          <p className="welcome-note">
            <Icon name="info" size={16} />
            <span>
              Demo: this prototype has no mail server.{' '}
              <a href={sent.devLink}>Open the link</a>
            </span>
          </p>
        )}

        <button type="button" className="btn btn-block welcome-submit" onClick={back}>
          Back to sign in
        </button>
      </AuthShell>
    );
  }

  // Otrais solis: parole. Atpakaļpoga aizstāj agrāko "Change" saiti pie e-pasta.
  return (
    <AuthShell onSubmit={submitPassword} onBack={back}>
      <h1 className="welcome-title">
        {step === 'signup' ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="welcome-lead welcome-email">{email}</p>

      {step === 'signup' && (
        <>
          <label className="label" htmlFor="name">Your name</label>
          <input
            id="name"
            className="input"
            type="text"
            autoComplete="name"
            placeholder="How should we call you?"
            value={name}
            onChange={(event) => { setName(event.target.value); setError(null); }}
            required
          />
        </>
      )}

      <label className={`label${step === 'signup' ? ' spaced' : ''}`} htmlFor="password">
        {step === 'signup' ? 'Password' : 'Your password'}
      </label>
      <div className="input-suffix">
        <input
          id="password"
          className={`input ${error?.code === 'AUTH-04' ? 'invalid' : ''}`.trim()}
          type={show ? 'text' : 'password'}
          autoComplete={step === 'signup' ? 'new-password' : 'current-password'}
          placeholder={step === 'signup' ? 'At least 10 characters' : 'Your password'}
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

      {step === 'signup' && (
        <>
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
        </>
      )}

      {error && <p className="error">{error.message} (code: {error.code})</p>}

      <button
        type="submit"
        className="btn btn-block welcome-submit"
        disabled={busy || (step === 'signup' ? !signupReady : !password)}
      >
        {busy
          ? (step === 'signup' ? 'Creating…' : 'Signing in…')
          : (step === 'signup' ? 'Create account' : 'Sign in')}
      </button>

      {step === 'signin' && (
        <button
          type="button"
          className="btn-link welcome-alt"
          onClick={() => { setStep('forgot'); setError(null); }}
        >Forgot password?</button>
      )}
    </AuthShell>
  );
}
