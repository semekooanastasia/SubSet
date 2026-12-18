'use client';

// S-13: bankas izraksta imports kā atsevišķs ekrāns.
// Agrāk tā bija loksne virs iestatījumiem, ko atvēra no sākuma ekrāna ar
// /iestatijumi?imports=1 — aiz loksnes pēkšņi bija pavisam cita sadaļa.
// Pie tam atrastie pakalpojumi ir saraksts jebkurā garumā, un mazā logā tas
// neietilpa. Lapai ir atpakaļpoga, visa vieta un kājene ar darbības pogu.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '../../../components/providers/StoreProvider.js';
import TopBar from '../../../components/ui/TopBar.js';
import Icon from '../../../components/ui/Icon.js';
import ServiceIcon from '../../../components/ui/ServiceIcon.js';
import { parseStatement } from '../../../lib/csv.js';
import { formatDate } from '../../../lib/domain/dates.js';
import { formatMoney } from '../../../lib/domain/money.js';

const STEPS = [
  'Export last month from your bank as a .csv file.',
  'We look for payments that repeat under the same name.',
  'You tick the ones to keep — nothing is added without you.',
];

export default function ImportsPage() {
  const router = useRouter();
  const { catalog, addMany } = useStore();
  const [candidates, setCandidates] = useState(null);
  const [selected, setSelected] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    // Lauks tiek notīrīts, citādi to pašu failu otrreiz izvēlēties nevar.
    event.target.value = '';
    const found = parseStatement(text, catalog);
    if (found.length === 0) {
      setCandidates(null);
      setError('No repeating payments were found in that file.');
      return;
    }
    setError('');
    setCandidates(found);
    setSelected(Object.fromEntries(found.map((item) => [item.key, true])));
  }

  function toggle(key) {
    setSelected((current) => ({ ...current, [key]: !current[key] }));
  }

  const chosen = (candidates || []).filter((item) => selected[item.key]);
  const allOn = candidates !== null && chosen.length === candidates.length;

  function toggleAll() {
    setSelected(Object.fromEntries((candidates || []).map((item) => [item.key, !allOn])));
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      await addMany(chosen.map((item) => ({
        catalogId: item.catalogId,
        name: item.name,
        amount: item.amount,
        cycle: 'monthly',
        category: item.category,
        nextPayment: item.date,
      })));
      router.replace('/sakums');
    } catch (caught) {
      setError(caught?.message || 'Could not add these subscriptions.');
      setBusy(false);
    }
  }

  // Pirmais solis: fails vēl nav izvēlēts.
  if (candidates === null) {
    return (
      <>
        <TopBar title="Bank import" back />

        <div className="content">
          <p className="lead">
            Add what you already pay for, without typing it in one by one.
          </p>

          <label className="file-drop">
            <span className="file-drop-icon"><Icon name="import" size={24} /></span>
            <span className="file-drop-title">Choose a .csv file</span>
            <span className="file-drop-hint">Your bank statement for last month</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFile}
              className="visually-hidden"
            />
          </label>

          {error && <p className="error">{error}</p>}

          <h2 className="section-title">How it works</h2>
          <ol className="steps">
            {STEPS.map((step, index) => (
              <li key={step}>
                <span className="step-no">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>

          <p className="state-hint">The file is read on your device and is not uploaded.</p>
        </div>
      </>
    );
  }

  // Otrais solis: atrastais saraksts un izvēle.
  return (
    <>
      <TopBar title="Bank import" back />

      <div className="content">
        <h2 className="section-title">
          {candidates.length} {candidates.length === 1 ? 'service found' : 'services found'}
          <button type="button" className="btn-link inline" onClick={toggleAll}>
            {allOn ? 'Clear all' : 'Select all'}
          </button>
        </h2>

        <div className="list">
          {candidates.map((item) => (
            <button
              key={item.key}
              type="button"
              className="card"
              onClick={() => toggle(item.key)}
              aria-pressed={Boolean(selected[item.key])}
            >
              <span className={`check ${selected[item.key] ? 'on' : ''}`.trim()}>
                {selected[item.key] && <Icon name="check" size={16} />}
              </span>
              <ServiceIcon
                catalogId={item.catalogId}
                category={item.category}
                name={item.name}
                size="icon-sm"
              />
              <span className="card-body">
                <span className="card-name">{item.name}</span>
                <span className="card-meta">{item.category} · {formatDate(item.date)}</span>
              </span>
              <span className="card-amount">{formatMoney(item.amount)}</span>
            </button>
          ))}
        </div>

        {error && <p className="error">{error}</p>}
      </div>

      <div className="action-bar">
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={chosen.length === 0 || busy}
          onClick={confirm}
        >
          {/* Ar nulli "Add 0 subscriptions" izskatās pēc kļūdas; poga tad saka, kas jādara. */}
          {busy && 'Adding…'}
          {!busy && chosen.length === 0 && 'Select what to add'}
          {!busy && chosen.length > 0
            && `Add ${chosen.length} ${chosen.length === 1 ? 'subscription' : 'subscriptions'}`}
        </button>
        <button
          type="button"
          className="btn-link"
          onClick={() => { setCandidates(null); setError(''); }}
        >Choose another file</button>
      </div>
    </>
  );
}
