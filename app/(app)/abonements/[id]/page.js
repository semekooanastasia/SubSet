'use client';

// S-10: abonementa detaļas, rediģēšana un dzēšana (S-10D).
// Vizuālais slānis seko Figma maketam (mezgls 107:3978).
import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '../../../../components/providers/StoreProvider.js';
import TopBar from '../../../../components/ui/TopBar.js';
import ServiceIcon from '../../../../components/ui/ServiceIcon.js';
import Icon from '../../../../components/ui/Icon.js';
import SubscriptionForm from '../../../../components/SubscriptionForm.js';
import ConfirmModal from '../../../../components/ConfirmModal.js';
import { brandGradient } from '../../../../lib/domain/logos.js';
import {
  daysUntil, formatFullDate, nextPaymentISO, shortDaysBadge,
} from '../../../../lib/domain/dates.js';
import {
  chargeAmount, formatMoney, isInTrial, yearlyEquivalent,
} from '../../../../lib/domain/money.js';

export default function AbonementaDetalasPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { subscriptions, catalog, status, update, remove } = useStore();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  if (status !== 'ready') return <div className="content"><p className="state-hint">Loading…</p></div>;

  const subscription = subscriptions.find((item) => item.id === id);
  if (!subscription) {
    return (
      <>
        <TopBar title="Subscription not found" back />
        <div className="content"><p className="state-hint">This subscription was deleted or is unavailable.</p></div>
      </>
    );
  }

  const catalogItem = catalog.find((item) => item.id === subscription.catalogId);
  const dueISO = nextPaymentISO(subscription);
  const days = daysUntil(dueISO);
  const trial = isInTrial(subscription);

  if (editing) {
    return (
      <>
        <TopBar title="Edit subscription" back />
        <div className="content">
          <SubscriptionForm
            catalogItem={catalogItem}
            initial={subscription}
            submitLabel="Save changes"
            onSubmit={async (values) => {
              await update(subscription.id, values);
              setEditing(false);
            }}
          />
        </div>
      </>
    );
  }

  // Galvas krāsa: pakalpojuma zīmols, bet kastomam abonementam — violetais.
  const brand = brandGradient(catalogItem?.color);
  const heroStyle = brand ? { '--brand-from': brand.from, '--brand-to': brand.to } : undefined;

  return (
    <>
      <header className="detail-hero" style={heroStyle}>
        <TopBar title="Plan details" back />

        <div className="detail-head">
          <ServiceIcon catalogId={subscription.catalogId} category={subscription.category} name={subscription.name} />
          <div>
            <h2 className="detail-name">{subscription.name}</h2>
            <p className="detail-amount">{formatMoney(chargeAmount(subscription))}</p>
          </div>
        </div>

        <div className="detail-actions">
          <button type="button" className="detail-action" onClick={() => setEditing(true)}>
            <span className="da-glyph"><Icon name="edit" /></span>
            Edit
          </button>
          <button type="button" className="detail-action" onClick={() => setConfirming(true)}>
            <span className="da-glyph"><Icon name="delete" /></span>
            Delete
          </button>
        </div>
      </header>

      <div className="content below-hero">
        <div className="info-list">
          <div className="info-row is-stacked">
            <span>Next payment</span>
            <span className="kv-value">
              <span>{formatFullDate(dueISO)}</span>
              <span className={`badge ${days <= 3 ? 'soon' : ''}`.trim()}>{shortDaysBadge(days)}</span>
            </span>
          </div>
          {trial && (
            <div className="info-row">
              <span>Trial until</span>
              <span>{formatFullDate(subscription.trialUntil)}</span>
            </div>
          )}
          <div className="info-row">
            <span>Billing</span>
            <span>{subscription.cycle === 'yearly' ? 'Yearly' : 'Monthly'}</span>
          </div>
          <div className="info-row"><span>Category</span><span>{subscription.category}</span></div>
          {subscription.planLabel && (
            <div className="info-row"><span>Plan</span><span>{subscription.planLabel}</span></div>
          )}
          <div className="info-row">
            <span>Total per year</span>
            <span>{formatMoney(yearlyEquivalent(subscription))}</span>
          </div>
        </div>

        {catalogItem?.cancelUrl && (
          <section className="cancel-card">
            <p>How to cancel this plan?</p>
            <a className="cancel-btn" href={catalogItem.cancelUrl} target="_blank" rel="noreferrer noopener">
              Learn More
            </a>
          </section>
        )}

        {error && <p className="error">{error.message} (code: {error.code})</p>}
      </div>

      {confirming && (
        <ConfirmModal
          title="Delete this subscription?"
          message={`"${subscription.name}" will be removed from the server.`}
          confirmLabel="Delete"
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false);
            try {
              await remove(subscription.id);
              router.replace('/sakums');
            } catch (caught) {
              setError(caught);
            }
          }}
        />
      )}
    </>
  );
}
