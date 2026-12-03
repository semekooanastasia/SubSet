'use client';

// S-14: pusgada izdevumu prognoze.
// Ekrāns atbild uz "cik man sanāks maksāt tuvākajos mēnešos" — tāpēc stabiņi
// pa mēnešiem un saraksts ar to, kas tieši maina summu.
import { useState } from 'react';
import Link from 'next/link';
import Icon from './ui/Icon.js';
import { formatMoney } from '../lib/domain/money.js';
import { changes, forecast } from '../lib/domain/forecast.js';

export default function StatsView({ subscriptions }) {
  const months = forecast(subscriptions);
  const upcoming = changes(subscriptions);
  const [picked, setPicked] = useState(0);

  const max = Math.max(...months.map((item) => item.total), 0.01);
  const current = months[picked];

  return (
    <>
      <header className="hero">
        <div className="hero-bar">
          <h1 className="hero-title">Analytics</h1>
          <Link className="hero-action" href="/iestatijumi" aria-label="Notifications">
            <Icon name="bell" />
            <span className="dot" />
          </Link>
        </div>

        <section className="stats-card glass">
          <div>
            <div className="fc-label">{current.label} {current.year}</div>
            <div className="fc-total">{formatMoney(current.total)}</div>
          </div>

          <div className="forecast">
            {months.map((item, index) => (
              <button
                key={item.key}
                type="button"
                className={`fc-col ${index === picked ? 'is-on' : ''}`.trim()}
                onClick={() => setPicked(index)}
                aria-pressed={index === picked}
                aria-label={`${item.label} ${item.year}, ${formatMoney(item.total)}`}
              >
                <span className="fc-track">
                  <span
                    className="fc-bar"
                    style={{ height: `${Math.max(3, (item.total / max) * 100)}%` }}
                  />
                </span>
                <span className="fc-month">{item.label.slice(0, 3)}</span>
              </button>
            ))}
          </div>
        </section>
      </header>

      <div className="content below-hero">
        <h2 className="cal-payments">What changes</h2>
        {upcoming.length === 0 ? (
          <p className="empty-sub" style={{ maxWidth: 'none' }}>
            Nothing changes in the next six months — you pay the same every month.
          </p>
        ) : (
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
        )}
      </div>
    </>
  );
}
