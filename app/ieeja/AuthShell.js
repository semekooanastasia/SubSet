'use client';

// Fons un ietvars, ko dala visi ieejas ekrāni: e-pasts, parole, reģistrācija,
// aizmirsta parole un jaunās paroles ekrāns no atjaunošanas saites.
//
// Agrāk zīmola gradients bija tikai pirmajam ekrānam, un pēc "Continue" cilvēks
// pēkšņi nokļuva uz baltas kartītes — izskatījās pēc citas lietotnes. Tagad
// fons visos soļos ir viens un tas pats, un mainās tikai saturs.
import Icon from '../../components/ui/Icon.js';

// Gaismas drumslas gar malām: vietas un izmēri izvēlēti ar roku, nevis pēc
// formulas — vienmērīgi izklātas tās izskatītos pēc rakstā, nevis nejauša
// spīduma. Neviena nekrīt virs teksta bloka.
const SPARKS = [
  { top: '9%', left: '86%', size: 14, opacity: .5 },
  { top: '22%', left: '7%', size: 8, opacity: .32 },
  { top: '33%', left: '95%', size: 9, opacity: .36 },
  { top: '74%', left: '91%', size: 13, opacity: .42 },
  { top: '88%', left: '12%', size: 9, opacity: .3 },
];

// `onBack` liek atpakaļpogu augšā, citādi tur stāv zīmols.
export default function AuthShell({ children, onBack, onSubmit }) {
  const Tag = onSubmit ? 'form' : 'div';
  return (
    <main className="screen welcome">
      {/* Rotājumi dzīvo savā kastē, kas tos apgriež. Agrāk apgriešana bija uz
          paša ekrāna, un tad pārlūks, ceļot fokusēto lauku redzeslaukā,
          pabīdīja visu saturu uz augšu — atpakaļpoga aizbrauca aiz malas, un
          atdabūt to nevarēja, jo ritjoslas nav. */}
      <div className="welcome-decor" aria-hidden="true">
        <span className="welcome-arc" />
        <span className="welcome-arc is-low" />
        {SPARKS.map((spark) => (
          <span
            key={`${spark.top}-${spark.left}`}
            className="spark"
            style={{
              top: spark.top,
              left: spark.left,
              '--s': `${spark.size}px`,
              '--o': spark.opacity,
            }}
          />
        ))}
      </div>

      <Tag className="welcome-form" onSubmit={onSubmit}>
        {onBack ? (
          <header className="topbar">
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <Icon name="arrow-back" />
            </button>
          </header>
        ) : (
          <div className="welcome-lockup">
            <span className="brand-dot" aria-hidden="true" />
            subset
          </div>
        )}

        <div className="welcome-body">{children}</div>

        {/* Sīkais teksts stāv formas apakšā, nevis satura blokā: tas pieder
            ekrānam, nevis konkrētajam solim, un zem pogas tas lasītos kā pogas
            paskaidrojums. Tas ir visos soļos, jo "turpinot" attiecas uz katru
            no tiem, ne tikai uz pirmo. */}
        <p className="welcome-terms">
          By continuing you agree to our <u>Terms of Use</u> and{' '}
          <u>Privacy Notice</u>.
        </p>
      </Tag>
    </main>
  );
}
