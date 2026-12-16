'use client';

// S-14: izdevumu analīze vienā kolonnā, bez pārslēga.
//   Augšā — kopsumma un kategorijas kā saraksts (kur nauda aiziet).
//   Apakšā — kolonnas pa mēnešiem (kad nauda aiziet).
// Kategorijas ir rindas, nevis plāksnītes: tā tās salīdzina no augšas uz leju,
// un katrai pietiek vietas ikonai, nosaukumam, plānu skaitam un summai vienā
// līnijā. Rinda ved uz kategorijas ekrānu (S-14A), nevis uz loksni.
// Procentu nav — tos var nolasīt no summām. Zem nosaukuma stāv
// dārgākā abonementa vārds un, ja ir vēl, to skaits aiz tā.
// Katra kolonna ved uz mēneša ekrānu (S-14B): diagramma rāda summu, bet
// ne to, kurš abonements to izmainīja.
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/domain/categories.js';
import Link from 'next/link';
import TopBar from './ui/TopBar.js';
import Icon from './ui/Icon.js';
import Columns from './ui/Columns.js';
import {
  formatMoney,
  monthlyEquivalent,
  monthlyTotal,
  roundCents,
} from '../lib/domain/money.js';
import { MONTHS_SHORT } from '../lib/domain/dates.js';
import { forecast } from '../lib/domain/forecast.js';
import Bell from './ui/Bell.js';

export default function StatsView({ subscriptions }) {
  const total = monthlyTotal(subscriptions);

  const groups = CATEGORIES
    .map((category) => {
      const plans = subscriptions.filter((sub) => sub.category === category);
      // Zem nosaukuma rāda dārgāko abonementu: tas kategoriju apraksta
      // vislabāk. Pārējos saskaita aiz tā kā "+3".
      const byAmount = [...plans].sort(
        (a, b) => monthlyEquivalent(b) - monthlyEquivalent(a),
      );
      return {
        category,
        color: CATEGORY_COLORS[category],
        icon: CATEGORY_ICONS[category],
        plans,
        top: byAmount[0],
        amount: roundCents(plans.reduce((sum, sub) => sum + monthlyEquivalent(sub), 0)),
      };
    })
    .filter((group) => group.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const months = forecast(subscriptions);
  const forecastTotal = roundCents(months.reduce((sum, item) => sum + item.total, 0));

  return (
    <>
      <TopBar title="Analytics" action={<Bell />} />

      <div className="content">
        <section className="stats-card">
          <div className="stats-head">
            <div className="stats-label">Monthly spend</div>
            <div className="stats-total">{formatMoney(total)}</div>
          </div>

          <div className="cat-list">
            {groups.map((group) => (
              <Link
                className="cat-row"
                key={group.category}
                href={`/statistika/${encodeURIComponent(group.category)}`}
                aria-label={`${group.category}, ${formatMoney(group.amount)}, ${group.plans.length} ${group.plans.length === 1 ? 'subscription' : 'subscriptions'}, open`}
              >
                <span
                  className="cat-ic"
                  style={{
                    color: group.color,
                    background: `color-mix(in srgb, ${group.color} 14%, transparent)`,
                  }}
                >
                  <Icon name={group.icon} size={20} />
                </span>
                <span className="cat-text">
                  <span className="cat-name">{group.category}</span>
                  <span className="cat-plans">
                    {group.top.name}
                    {group.plans.length > 1 && (
                      <span className="cat-more"> +{group.plans.length - 1}</span>
                    )}
                  </span>
                </span>
                <span className="cat-amount">{formatMoney(group.amount)}</span>
                <Icon name="chevron-right" size={20} className="muted" />
              </Link>
            ))}
          </div>
        </section>

        <section className="stats-card">
          <div className="stats-head">
            <div className="stats-label">Next six months</div>
            <div className="stats-total">{formatMoney(forecastTotal)}</div>
          </div>

          <Columns
            items={months.map((item, index) => ({
              key: item.key,
              value: item.total,
              label: MONTHS_SHORT[item.month],
              muted: index > 0,
              href: `/statistika/menesis/${item.key}`,
            }))}
            formatValue={formatMoney}
            label={months.map((item) => `${item.label} ${formatMoney(item.total)}`).join(', ')}
          />
          <p className="columns-hint">Tap a month to see what is charged in it.</p>
        </section>
      </div>
    </>
  );
}
