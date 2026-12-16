'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import TopBar from '../../../components/ui/TopBar.js';
import Icon from '../../../components/ui/Icon.js';
import ServiceIcon from '../../../components/ui/ServiceIcon.js';
import { useStore } from '../../../components/providers/StoreProvider.js';
import { alertsFor, liveAlerts } from '../../../lib/domain/alerts.js';
import { loadDismissed, saveDismissed } from '../../../lib/settings.js';
import { formatDateWithWeekday, shortDaysBadge } from '../../../lib/domain/dates.js';
import { formatMoney, roundCents } from '../../../lib/domain/money.js';

// Cik tiks ieturēts šajā reizē. Izmēģinājuma beigās tā ir pirmā pilnā maksa.
function amountDue(alert, sub) {
  if (alert.kind === 'trial') return roundCents(sub?.amountAfterTrial ?? sub?.amount ?? 0);
  return roundCents(sub?.amount ?? 0);
}

export default function NotificationsPage() {
  const { subscriptions, settings, status } = useStore();
  const [dismissed, setDismissed] = useState({});

  useEffect(() => { setDismissed(loadDismissed()); }, []);

  function keep(id) {
    const next = { ...dismissed, [id]: true };
    setDismissed(next);
    saveDismissed(next);
  }

  const alerts = alertsFor(subscriptions);
  const live = liveAlerts(alerts, settings, dismissed);
  const liveIds = new Set(live.map((alert) => alert.id));
  const later = alerts.filter((alert) => !liveIds.has(alert.id));
  const subById = Object.fromEntries(subscriptions.map((sub) => [sub.id, sub]));
  const groups = [
    { key: 'week', title: 'This week', items: later.filter((a) => a.days <= 7) },
    { key: 'later', title: 'Later this month', items: later.filter((a) => a.days > 7) },
  ]
    .filter((group) => group.items.length > 0)
    .map((group) => ({
      ...group,
      total: roundCents(
        group.items.reduce((sum, a) => sum + amountDue(a, subById[a.subscriptionId]), 0),
      ),
    }));

  return (
    <>
      <TopBar title="Notifications" back />
      <div className="content">
        {!settings.notificationsEnabled && (
          <Link className="nudge" href="/iestatijumi">
            <Icon name="bell" size={20} />
            <div>
              <p className="nudge-title">Reminders are off</p>
              <p className="nudge-text">Turn them on so SubSet can warn you before a payment.</p>
            </div>
            <Icon name="chevron-right" size={20} />
          </Link>
        )}

        {status === 'ready' && alerts.length === 0 && (
          <div className="empty">
            <div className="empty-art" aria-hidden="true"><Icon name="bell" size={28} /></div>
            <h2 className="empty-title">Nothing to tell you</h2>
            <p className="empty-text">
              No payments in the next 30 days. Reminders will show up here first.
            </p>
          </div>
        )}

        {live.length > 0 && (
          <>
            <h2 className="list-title">New</h2>
            {live.map((alert) => (
              <article className="alert" key={alert.id}>
                <div className="alert-head">
                  <ServiceIcon
                    catalogId={subById[alert.subscriptionId]?.catalogId}
                    category={subById[alert.subscriptionId]?.category}
                    name={subById[alert.subscriptionId]?.name || ''}
                  />
                  <div className="alert-copy">
                    <p className="alert-title">{alert.title}</p>
                    <p className="alert-body">{alert.body}</p>
                  </div>
                </div>
                <div className="alert-actions">
                  <button type="button" className="alert-btn" onClick={() => keep(alert.id)}>
                    Yes, keep
                  </button>
                  <Link className="alert-btn" href={`/abonements/${alert.subscriptionId}`}>
                    How to cancel?
                  </Link>
                </div>
              </article>
            ))}
          </>
        )}

        {groups.map((group) => (
          <section key={group.key}>
            <h2 className="section-title">
              {group.title}
              <span className="day-total">{formatMoney(group.total)}</span>
            </h2>
            <div className="info-list">
              {group.items.map((alert) => (
                <Link
                  className="alert-row"
                  href={`/abonements/${alert.subscriptionId}`}
                  key={alert.id}
                >
                  <ServiceIcon
                    catalogId={subById[alert.subscriptionId]?.catalogId}
                    category={subById[alert.subscriptionId]?.category}
                    name={alert.name}
                  />
                  <div className="row-body">
                    <div className="row-name">{alert.name}</div>
                    <div className="row-meta">
                      {alert.kind === 'trial'
                        ? `Trial ends ${formatDateWithWeekday(alert.dueISO)}`
                        : formatDateWithWeekday(alert.dueISO)}
                    </div>
                  </div>
                  <div className="row-right">
                    <div className="row-amount">{alert.amount}</div>
                    {alert.days <= 3 && (
                      <span className="badge soon">{shortDaysBadge(alert.days)}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}

      </div>
    </>
  );
}
