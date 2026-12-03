import Icon from './Icon.js';
import { formatMoney, monthlyTotal, yearlyTotal } from '../../lib/domain/money.js';

// Kopsummas "stikla" kartīte sākuma ekrāna gradienta galvā (Figma 100:1732).
export default function TotalCard({ subscriptions }) {
  const count = subscriptions.length;

  return (
    <section className="summary-card glass">
      <div>
        <div className="summary-label">Monthly spend</div>
        <div className="summary-value">{formatMoney(monthlyTotal(subscriptions))}</div>
      </div>
      <div className="summary-meta">
        <span className="meta-pill">
          <Icon name="calendar" size={16} />
          {formatMoney(yearlyTotal(subscriptions))} / year
        </span>
        <span className="meta-pill">
          <Icon name="check-circle" size={16} />
          {count} active {count === 1 ? 'plan' : 'plans'}
        </span>
      </div>
    </section>
  );
}
