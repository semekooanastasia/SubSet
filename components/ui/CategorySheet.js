'use client';

// Kategorijas detaļas: kuri tieši abonementi veido tās summu.
import SubscriptionRow from './SubscriptionRow.js';
import { formatMoney, monthlyEquivalent, roundCents } from '../../lib/domain/money.js';

export default function CategorySheet({ group, total, onClose }) {
  const share = total > 0 ? Math.round((group.amount / total) * 100) : 0;
  const plans = [...group.plans].sort(
    (a, b) => monthlyEquivalent(b) - monthlyEquivalent(a),
  );

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-label={`${group.category} subscriptions`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grabber" />
        <div className="sheet-head">
          <h2>
            <span className="cat-dot" style={{ background: group.color }} />
            {group.category}
          </h2>
          <button type="button" className="btn-link" onClick={onClose}>Close</button>
        </div>

        <p className="sheet-lead">
          {formatMoney(group.amount)} a month · {share}% of your spending ·{' '}
          {plans.length} {plans.length === 1 ? 'plan' : 'plans'}
        </p>

        <div className="card-list">
          {plans.map((sub) => (
            <SubscriptionRow key={sub.id} subscription={sub} />
          ))}
        </div>

        <p className="sheet-note">
          Yearly plans are shown as their monthly share:{' '}
          {formatMoney(roundCents(group.amount * 12))} a year in total.
        </p>
      </div>
    </div>
  );
}
