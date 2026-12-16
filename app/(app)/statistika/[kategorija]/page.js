'use client';

// S-14A: kategorijas detaļas kā atsevišķs ekrāns, nevis loksne.
// Loksnē saraksts bija iespiests mazā lodziņā, un ar daudziem abonementiem
// tas tur vairs neietilpst. Ekrānam ir visa vieta un parastā atpakaļpoga.
// Galva: summa kreisā malā, ikona labā, bet daļa un gada summa — divos
// parakstītos lauciņos zem svītras. Agrāk te bija viena gara rinda ar punktu
// vidū; tā karājās zem ikonas un nebija skaidrs, uz ko tā attiecas.
import { use } from 'react';
import { useStore } from '../../../../components/providers/StoreProvider.js';
import TopBar from '../../../../components/ui/TopBar.js';
import Icon from '../../../../components/ui/Icon.js';
import SubscriptionRow from '../../../../components/ui/SubscriptionRow.js';
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS } from '../../../../lib/domain/categories.js';
import {
  formatMoney, monthlyEquivalent, monthlyTotal, roundCents,
} from '../../../../lib/domain/money.js';

export default function KategorijasPage({ params }) {
  const { kategorija } = use(params);
  const category = decodeURIComponent(kategorija);
  const { subscriptions, catalog, status } = useStore();

  if (status !== 'ready') {
    return <div className="content"><p className="state-hint">Loading…</p></div>;
  }

  if (!CATEGORIES.includes(category)) {
    return (
      <>
        <TopBar title="Category not found" back />
        <div className="content">
          <p className="state-hint">There is no such category.</p>
        </div>
      </>
    );
  }

  const plans = subscriptions
    .filter((sub) => sub.category === category)
    .sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));

  const amount = roundCents(
    plans.reduce((sum, sub) => sum + monthlyEquivalent(sub), 0),
  );
  const total = monthlyTotal(subscriptions);
  const share = total > 0 ? Math.round((amount / total) * 100) : 0;
  const color = CATEGORY_COLORS[category];

  return (
    <>
      <TopBar title={category} back />

      <div className="content">
        <section className="stats-card">
          <div className="cat-hero">
            <div>
              <div className="stats-label">A month</div>
              <div className="stats-total">{formatMoney(amount)}</div>
            </div>
            <span
              className="cat-ic lg"
              style={{
                color,
                background: `color-mix(in srgb, ${color} 14%, transparent)`,
              }}
              aria-hidden="true"
            >
              <Icon name={CATEGORY_ICONS[category]} size={24} />
            </span>
          </div>
          <dl className="cat-facts">
            <div>
              <dt>Share of spending</dt>
              <dd>{share}%</dd>
            </div>
            <div>
              <dt>A year</dt>
              <dd>{formatMoney(roundCents(amount * 12))}</dd>
            </div>
          </dl>
        </section>

        {plans.length === 0 ? (
          <p className="state-hint">No subscriptions in this category yet.</p>
        ) : (
          <>
            <h2 className="section-title">
              {plans.length} {plans.length === 1 ? 'subscription' : 'subscriptions'}
            </h2>
            <div className="list">
              {plans.map((sub) => (
                <SubscriptionRow
                  key={sub.id}
                  subscription={sub}
                  catalogItem={catalog.find((item) => item.id === sub.catalogId)}
                />
              ))}
            </div>
          </>
        )}

        {plans.some((sub) => sub.cycle === 'yearly') && (
          <p className="state-hint">
            Yearly plans are counted as their monthly share.
          </p>
        )}
      </div>
    </>
  );
}
