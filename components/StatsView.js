'use client';

// S-14: izdevumu analīze divos skatos.
//   By category — kur aiziet nauda; uzsitiens pa rindu rāda abonementus;
//   By month    — cik maksā katrs no tuvākajiem mēnešiem.
// Bez gradienta galvas: pārslēgs stāv tieši virs satura, ko tas maina.
import { useState } from 'react';
import Link from 'next/link';
import { CATEGORIES, CATEGORY_COLORS } from '../lib/domain/categories.js';
import TopBar from './ui/TopBar.js';
import Icon from './ui/Icon.js';
import CategorySheet from './ui/CategorySheet.js';
import { formatMoney, monthlyEquivalent, monthlyTotal, roundCents } from '../lib/domain/money.js';
import { changes, forecast } from '../lib/domain/forecast.js';
import Bell from './ui/Bell.js';

export default function StatsView({ subscriptions }) {
  const [mode, setMode] = useState('category');
  const [open, setOpen] = useState(null);

  const total = monthlyTotal(subscriptions);

  const groups = CATEGORIES
    .map((category) => {
      const plans = subscriptions.filter((sub) => sub.category === category);
      return {
        category,
        color: CATEGORY_COLORS[category],
        plans,
        amount: roundCents(plans.reduce((sum, sub) => sum + monthlyEquivalent(sub), 0)),
      };
    })
    .filter((group) => group.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const share = (amount) => (total > 0 ? (amount / total) * 100 : 0);

  const months = forecast(subscriptions);
  const upcoming = changes(subscriptions);
  const monthMax = Math.max(...months.map((item) => item.total), 0.01);

  return (
    <>
      <TopBar
        title="Analytics"
        action={(
          <Bell />
        )}
      />

      <div className="content">
        <div className="seg">
          <button
            type="button"
            className={mode === 'category' ? 'on' : ''}
            onClick={() => setMode('category')}
            aria-pressed={mode === 'category'}
          >By category</button>
          <button
            type="button"
            className={mode === 'month' ? 'on' : ''}
            onClick={() => setMode('month')}
            aria-pressed={mode === 'month'}
          >By month</button>
        </div>

        {mode === 'category' ? (
          <>
            <div className="stats-head">
              <div className="stats-label">Monthly spend</div>
              <div className="stats-total">{formatMoney(total)}</div>
            </div>
            <div
              className="split-bar"
              role="img"
              aria-label={groups.map((g) => `${g.category} ${Math.round(share(g.amount))}%`).join(', ')}
            >
              {groups.map((group) => (
                <span
                  key={group.category}
                  style={{ width: `${share(group.amount)}%`, background: group.color }}
                />
              ))}
            </div>
            <div className="info-list">
              {groups.map((group) => (
                <button
                  type="button"
                  className="cat-row"
                  key={group.category}
                  onClick={() => setOpen(group)}
                  aria-label={`${group.category}, ${formatMoney(group.amount)}, show subscriptions`}
                >
                  <span className="cat-head">
                    <span className="cat-dot" style={{ background: group.color }} />
                    <span className="cat-name">{group.category}</span>
                    <span className="cat-amount">
                      {formatMoney(group.amount)}
                      <span className="cat-share">{Math.round(share(group.amount))}%</span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </span>
                  <span className="cat-bar">
                    <span style={{ width: `${share(group.amount)}%`, background: group.color }} />
                  </span>
                  <span className="cat-plans">
                    {group.plans.length} {group.plans.length === 1 ? 'plan' : 'plans'}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="stats-head">
              <div className="stats-label">Next six months</div>
              <div className="stats-total">
                {formatMoney(roundCents(months.reduce((sum, m) => sum + m.total, 0)))}
              </div>
            </div>
            <div className="info-list">
              {months.map((item) => (
                <div className="cat-row" key={item.key}>
                  <span className="cat-head">
                    <span className="cat-name">{item.label} {item.year}</span>
                    <span className="cat-amount">{formatMoney(item.total)}</span>
                  </span>
                  <span className="cat-bar">
                    <span
                      style={{
                        width: `${Math.max(2, (item.total / monthMax) * 100)}%`,
                        background: 'var(--primary)',
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>

            {upcoming.length > 0 && (
              <>
                <h2 className="cal-payments" style={{ marginTop: 24 }}>What changes</h2>
                <div className="info-list">
                  {upcoming.map((change) => (
                    <div className="info-row" key={change.id}>
                      <span className="change-name">
                        {change.name}
                        <span className="change-when">from {change.label}</span>
                      </span>
                      <span className={change.delta > 0 ? 'change-up' : 'change-down'}>
                        {change.delta > 0 ? '+' : '−'}{formatMoney(Math.abs(change.delta))}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {open && (
        <CategorySheet group={open} total={total} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
