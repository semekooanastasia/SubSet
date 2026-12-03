'use client';

// S-04: sākuma ekrāns ar četriem stāvokļiem (ielāde, tukšs, kļūda, dati).
// Vizuālais slānis seko Figma maketam (mezgls 100:1728).
import { useState } from 'react';
import Link from 'next/link';
import { useStore } from '../../../components/providers/StoreProvider.js';
import Icon from '../../../components/ui/Icon.js';
import TotalCard from '../../../components/ui/TotalCard.js';
import SubscriptionRow from '../../../components/ui/SubscriptionRow.js';
import LoadingState from '../../../components/states/LoadingState.js';
import EmptyState from '../../../components/states/EmptyState.js';
import ErrorState from '../../../components/states/ErrorState.js';
import { chargeAmount } from '../../../lib/domain/money.js';

const QUICK_ACTIONS = [
  { href: '/pievienot', icon: 'add', label: 'From list', filled: true },
  { href: '/pievienot/manuali', icon: 'edit', label: 'Custom plan' },
  { href: '/iestatijumi?imports=1', icon: 'import', label: 'Bank import' },
];

export default function SakumsPage() {
  const { status, error, sorted, catalog, reload } = useStore();
  const [sortBy, setSortBy] = useState('date');
  const catalogById = Object.fromEntries(catalog.map((item) => [item.id, item]));

  // Maketā saraksts ir kārtots pēc tuvākā maksājuma; poga pārslēdz uz summu.
  const items = sortBy === 'date'
    ? sorted
    : [...sorted].sort((a, b) => chargeAmount(b) - chargeAmount(a));

  const ready = status === 'ready';

  return (
    <>
      <header className="hero">
        <div className="hero-bar">
          <h1 className="hero-title">My plans</h1>
          <Link className="hero-action" href="/iestatijumi" aria-label="Notifications">
            <Icon name="bell" />
            <span className="dot" />
          </Link>
        </div>

        {ready && (
          <>
            <TotalCard subscriptions={sorted} />
            <nav className="quick-actions">
              {QUICK_ACTIONS.map((action) => (
                <Link key={action.href} className="quick-action" href={action.href}>
                  <span className={`qa-glyph glass ${action.filled ? 'is-filled' : ''}`.trim()}>
                    <Icon name={action.icon} />
                  </span>
                  {action.label}
                </Link>
              ))}
            </nav>
          </>
        )}
      </header>

      <div className="content below-hero">
        {status === 'loading' && <LoadingState />}

        {status === 'error' && <ErrorState error={error} onRetry={reload} />}

        {ready && (
          <>
            <div className="list-head">
              <h2>All subscriptions</h2>
              <button
                type="button"
                className="list-sort"
                onClick={() => setSortBy(sortBy === 'date' ? 'amount' : 'date')}
                aria-label={`Sort by ${sortBy === 'date' ? 'amount' : 'date'}`}
              >
                <Icon name="sort" size={18} />
                Sort
              </button>
            </div>
            {sorted.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="card-list">
                {items.map((subscription) => (
                  <SubscriptionRow
                    key={subscription.id}
                    subscription={subscription}
                    catalogItem={catalogById[subscription.catalogId]}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
