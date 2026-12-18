'use client';

// S-14B: viena mēneša ekrāns, ko atver, uzsitot uz diagrammas kolonnas.
// Diagramma pasaka summu, bet ne to, kas tajā mainījies. Šeit augšā stāv
// starpība pret iepriekšējo mēnesi, tad "kas atšķiras" (ja ir ko rādīt),
// un tad katrs norakstījums ar savu datumu.
//
// Adresē ir forecast() atslēga — gads un mēneša INDEKSS (0 = janvāris),
// tāpēc "2026-11" ir 2026. gada decembris.
import { use } from 'react';
import { useStore } from '../../../../../components/providers/StoreProvider.js';
import TopBar from '../../../../../components/ui/TopBar.js';
import ServiceIcon from '../../../../../components/ui/ServiceIcon.js';
import { MONTHS, formatDateWithWeekday } from '../../../../../lib/domain/dates.js';
import { formatDelta, formatMoney } from '../../../../../lib/domain/money.js';
import { FORECAST_MONTHS, monthDetail } from '../../../../../lib/domain/forecast.js';

// Kāpēc summa mainījusies. Precīzāk par "+12,99€" bez paskaidrojuma.
function reason(diff) {
  if (diff.was === 0) {
    return diff.cycle === 'yearly' ? 'Yearly payment falls here' : 'First full payment';
  }
  if (diff.now === 0) {
    return diff.cycle === 'yearly' ? 'No yearly payment this month' : 'Nothing is taken';
  }
  return diff.delta > 0 ? 'Costs more this month' : 'Costs less this month';
}

export default function MenesaPage({ params }) {
  const { menesis } = use(params);
  const { subscriptions, status } = useStore();

  if (status !== 'ready') {
    return <div className="content"><p className="state-hint">Loading…</p></div>;
  }

  const [year, month] = String(menesis).split('-').map(Number);
  const today = new Date();
  const index = Number.isInteger(year) && Number.isInteger(month)
    ? (year - today.getFullYear()) * 12 + (month - today.getMonth())
    : -1;

  if (index < 0 || index >= FORECAST_MONTHS || month < 0 || month > 11) {
    return (
      <>
        <TopBar title="Month not found" back />
        <div className="content">
          <p className="state-hint">The forecast only covers the next {FORECAST_MONTHS} months.</p>
        </div>
      </>
    );
  }

  const detail = monthDetail(subscriptions, index, today);
  const delta = detail.previousTotal === null ? null : detail.total - detail.previousTotal;

  return (
    <>
      <TopBar title={`${MONTHS[month]} ${year}`} back />

      <div className="content">
        <section className="stats-card">
          <div className="cat-hero">
            <div>
              <div className="stats-label">{index === 0 ? 'This month' : 'Will be taken'}</div>
              <div className="stats-total">{formatMoney(detail.total)}</div>
            </div>
          </div>
          <dl className="cat-facts">
            <div>
              <dt>Payments</dt>
              <dd>{detail.charges.length}</dd>
            </div>
            {delta !== null && (
              <div>
                <dt>vs {detail.previousLabel}</dt>
                {/* Nulle nav ne labs, ne slikts, tāpēc bez krāsas un vārdiem. */}
                <dd className={delta > 0 ? 'delta-up' : (delta < 0 ? 'delta-down' : '')}>
                  {delta === 0 ? 'The same' : formatDelta(delta)}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {detail.diffs.length > 0 && (
          <>
            <h2 className="section-title">What changes</h2>
            <div className="info-list">
              {detail.diffs.map((diff) => (
                <div className="alert-row" key={diff.subscriptionId}>
                  <ServiceIcon
                    catalogId={diff.catalogId}
                    category={diff.category}
                    name={diff.name}
                  />
                  <div className="row-body">
                    <div className="row-name">{diff.name}</div>
                    <div className="row-meta">{reason(diff)}</div>
                  </div>
                  <div className={`row-amount ${diff.delta > 0 ? 'delta-up' : 'delta-down'}`}>
                    {formatDelta(diff.delta)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {detail.charges.length === 0 ? (
          <p className="state-hint">Nothing is charged this month.</p>
        ) : (
          <>
            <h2 className="section-title">
              Every payment
              <span className="day-total">{formatMoney(detail.total)}</span>
            </h2>
            <div className="info-list">
              {detail.charges.map((charge) => (
                <div className="alert-row" key={`${charge.subscriptionId}-${charge.iso}`}>
                  <ServiceIcon
                    catalogId={charge.catalogId}
                    category={charge.category}
                    name={charge.name}
                  />
                  <div className="row-body">
                    <div className="row-name">{charge.name}</div>
                    <div className="row-meta">{formatDateWithWeekday(charge.iso)}</div>
                  </div>
                  <div className="row-amount">
                    {charge.amount === 0 ? 'Free' : formatMoney(charge.amount)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
