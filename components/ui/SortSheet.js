'use client';

// Kārtošanas izvēle sākuma ekrānā. Poga "Sort" atver loksni, nevis klusi
// pārslēdz režīmu — tā vienmēr redzams, kurš kārtojums ir ieslēgts.
import { chargeAmount } from '../../lib/domain/money.js';
import { nextPaymentISO } from '../../lib/domain/dates.js';

export const SORTS = [
  { id: 'date', label: 'Next payment', hint: 'Soonest first' },
  { id: 'price-desc', label: 'Price', hint: 'Most expensive first' },
  { id: 'price-asc', label: 'Price', hint: 'Cheapest first' },
  { id: 'name', label: 'Name', hint: 'A to Z' },
];

export function sortSubscriptions(subscriptions, sortId) {
  const list = [...subscriptions];
  switch (sortId) {
    case 'price-desc':
      return list.sort((a, b) => chargeAmount(b) - chargeAmount(a));
    case 'price-asc':
      return list.sort((a, b) => chargeAmount(a) - chargeAmount(b));
    case 'name':
      return list.sort((a, b) => a.name.localeCompare(b.name));
    default:
      return list.sort((a, b) => nextPaymentISO(a).localeCompare(nextPaymentISO(b)));
  }
}

export default function SortSheet({ value, onPick, onClose }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-label="Sort subscriptions"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grabber" />
        <div className="sheet-head">
          <h2>Sort by</h2>
          <button type="button" className="btn-link" onClick={onClose}>Close</button>
        </div>
        <div className="info-list">
          {SORTS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`radio-row ${value === item.id ? 'on' : ''}`.trim()}
              onClick={() => onPick(item.id)}
              aria-pressed={value === item.id}
            >
              <span className="radio-mark" aria-hidden="true" />
              <span className="row-label">
                {item.label}
                <span className="row-sub">{item.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
