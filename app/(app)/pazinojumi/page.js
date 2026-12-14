'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import TopBar from '../../../components/ui/TopBar.js';
import Icon from '../../../components/ui/Icon.js';
import ServiceIcon from '../../../components/ui/ServiceIcon.js';
import { useStore } from '../../../components/providers/StoreProvider.js';
import { alertsFor, liveAlerts } from '../../../lib/domain/alerts.js';
import { loadDismissed, saveDismissed } from '../../../lib/settings.js';
import { formatLongWeekdayDate, shortDaysBadge } from '../../../lib/domain/dates.js';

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

        {later.length > 0 && (
          <>
            <h2 className="list-title">Coming up</h2>
            <div className="info-list">
              {later.map((alert) => (
                <Link className="row" href={`/abonements/${alert.subscriptionId}`} key={alert.id}>
                  <ServiceIcon
                    catalogId={subById[alert.subscriptionId]?.catalogId}
                    category={subById[alert.subscriptionId]?.category}
                    name={alert.name}
                  />
                  <div className="row-body">
                    <div className="row-name">{alert.name}</div>
                    <div className="row-meta">
                      {alert.kind === 'trial'
                        ? `Trial ends ${formatLongWeekdayDate(alert.dueISO)}`
                        : `Payment ${formatLongWeekdayDate(alert.dueISO)}`}
                    </div>
                  </div>
                  <div className="row-right">
                    <div className="row-amount">{alert.amount}</div>
                    <span className={`badge ${alert.days <= 3 ? 'soon' : ''}`.trim()}>
                      {shortDaysBadge(alert.days)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
