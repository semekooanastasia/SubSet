'use client';

import { useState } from 'react';
import { parseStatement } from '../lib/csv.js';
import { formatDate } from '../lib/domain/dates.js';
import { formatMoney } from '../lib/domain/money.js';
import ServiceIcon from './ui/ServiceIcon.js';
import Icon from './ui/Icon.js';

export default function ImportSheet({ catalog = [], onImport, onClose }) {
  const findCatalogItem = (id) => catalog.find((item) => item.id === id) || null;
  const [candidates, setCandidates] = useState(null);
  const [selected, setSelected] = useState({});
  const [error, setError] = useState('');

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    const text = await file.text();
    const found = parseStatement(text, catalog);
    if (found.length === 0) {
      setCandidates([]);
      setError('No recurring payments were found in this file.');
      return;
    }
    setCandidates(found);
    setSelected(Object.fromEntries(found.map((item) => [item.key, true])));
  }

  function toggle(key) {
    setSelected((current) => ({ ...current, [key]: !current[key] }));
  }

  function confirm() {
    const chosen = (candidates || []).filter((item) => selected[item.key]);
    onImport(chosen);
  }

  const chosenCount = Object.values(selected).filter(Boolean).length;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(event) => event.stopPropagation()}>
        <div className="grabber" />
        <div className="sheet-head">
          <h2>Import from a bank statement</h2>
          <button type="button" className="btn-link" onClick={onClose}>Close</button>
        </div>

        {candidates === null ? (
          <>
            <label className="file-drop" style={{ display: 'block' }}>
              <div className="file-drop-icon"><Icon name="add" size={28} /></div>
              Choose a .csv file with last month’s bank statement
              <input type="file" accept=".csv,text/csv" onChange={handleFile} style={{ display: 'none' }} />
            </label>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              We’ll scan the transactions and let you confirm the recurring payments we recognize.
            </p>
          </>
        ) : (
          <>
            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
            {candidates.length > 0 && (
              <>
                <p className="section-title">Services found</p>
                <div className="list">
                  {candidates.map((item) => {
                    const catalogItem = findCatalogItem(item.catalogId);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className="card"
                        onClick={() => toggle(item.key)}
                      >
                        <span className={`check ${selected[item.key] ? 'on' : ''}`}>
                          {selected[item.key] && <Icon name="check" size={16} />}
                        </span>
                        <ServiceIcon
                          catalogId={item.catalogId}
                          category={item.category}
                          name={item.name}
                          size="icon-sm"
                        />
                        <div className="card-body">
                          <div className="card-name">{item.name}</div>
                          <div className="card-meta">
                            {item.category} · {formatDate(item.date)}
                          </div>
                        </div>
                        <div className="card-right">
                          <div className="card-amount">{formatMoney(item.amount)}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="sheet-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={chosenCount === 0}
                onClick={confirm}
              >
                Import ({chosenCount})
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
