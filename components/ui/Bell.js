'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon.js';
import { useStore } from '../providers/StoreProvider.js';
import { alertsFor, liveAlerts } from '../../lib/domain/alerts.js';
import { loadDismissed } from '../../lib/settings.js';

// Punktiņš uz zvaniņa parādās tikai tad, kad tiešām ir kas jauns.
export default function Bell({ variant = 'icon-btn' }) {
  const { subscriptions, settings } = useStore();
  const [dismissed, setDismissed] = useState({});

  useEffect(() => { setDismissed(loadDismissed()); }, []);

  const count = liveAlerts(alertsFor(subscriptions), settings, dismissed).length;

  return (
    <Link
      className={variant}
      href="/pazinojumi"
      aria-label={count ? `Notifications, ${count} new` : 'Notifications'}
    >
      <Icon name="bell" />
      {count > 0 && <span className="dot" />}
    </Link>
  );
}
