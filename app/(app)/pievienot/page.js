'use client';

// S-05: pakalpojumu katalogs. Vizuālais slānis seko Figma maketam (mezgls 107:3408).
import { useState } from 'react';
import Link from 'next/link';
import { useStore } from '../../../components/providers/StoreProvider.js';
import TopBar from '../../../components/ui/TopBar.js';
import ServiceIcon from '../../../components/ui/ServiceIcon.js';
import Icon from '../../../components/ui/Icon.js';
import LoadingState from '../../../components/states/LoadingState.js';
import ErrorState from '../../../components/states/ErrorState.js';
import { formatMoney } from '../../../lib/domain/money.js';

// Režģī nosaukumam jāietilpst vienā rindā, tāpēc tarifa vārds netiek rādīts:
// "YouTube Premium" kļūst par "YouTube", tāpat kā maketā.
function gridName(name) {
  return name.replace(/\s+(Premium|Plus)$/, '');
}

export default function KatalogsPage() {
  const { catalog, status, error, reload } = useStore();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('All');

  const tabs = ['All', ...new Set(catalog.map((item) => item.category))];
  const visible = catalog.filter((item) => {
    const matchesTab = tab === 'All' || item.category === tab;
    const matchesQuery = item.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchesTab && matchesQuery;
  });

  return (
    <>
      <TopBar title="Add from list" back />

      <div className="content">
        {status === 'loading' && <LoadingState />}
        {status === 'error' && <ErrorState error={error} onRetry={reload} />}

        {status === 'ready' && (
          <div className="catalog-body">
            <div className="search-group">
            <div className="search-field">
              <Icon name="search" size={24} className="search-icon" />
              <input
                className="input search"
                placeholder="Search for a plan..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            <div className="tabs">
              {tabs.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`tab-link ${tab === item ? 'active' : ''}`}
                  onClick={() => setTab(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            </div>

            <section className="promo">
              <p className="promo-text">Didn’t find a plan?</p>
              <Link className="promo-btn" href="/pievienot/manuali">Add Custom</Link>
            </section>

            {visible.length === 0 ? (
              <p className="state-hint">Nothing found.</p>
            ) : (
              <div className="catalog-grid">
                {visible.map((item) => {
                  const cheapest = Math.min(...item.plans.map((plan) => plan.amount));
                  return (
                    <Link key={item.id} className="catalog-item" href={`/pievienot/${item.id}`}>
                      <ServiceIcon catalogId={item.id} category={item.category} name={item.name} />
                      <span className="catalog-name">{gridName(item.name)}</span>
                      <span className="catalog-price">
                        {item.plans.length > 1 ? 'from ' : ''}{formatMoney(cheapest)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
