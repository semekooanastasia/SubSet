'use client';

// S-11: maksājumu kalendārs. Vizuālais slānis seko Figma maketam (mezgls 107:4659).
//
// Divi stāvokļi, lai režģis un saraksts viens otram neruna pretī:
//   bez izvēles  — saraksts rāda visu mēnesi (ekrāns nepaliek tukšs);
//   diena izvēlēta — saraksts rāda tikai to dienu, un ir poga atgriezties.
// Šodienas aplītis ir atsevišķa zīme un nav atkarīgs no izvēles.
import { useState } from 'react';
import Link from 'next/link';
import {
  MONTHS, WEEKDAYS_SHORT, formatDateWithWeekday, fromISO, nextPaymentISO, toISO,
} from '../lib/domain/dates.js';
import { CATEGORY_COLORS } from '../lib/domain/categories.js';
import { chargeAmount, formatMoney, roundCents } from '../lib/domain/money.js';
import SubscriptionRow from './ui/SubscriptionRow.js';
import Icon from './ui/Icon.js';
import Bell from './ui/Bell.js';

const FALLBACK_DOT = '#8A8F98';

export default function CalendarView({ subscriptions, catalogById = {} }) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;

  // Maksājumi šajā mēnesī (ieskaitot gada abonementus, kas iekrīt šajā mēnesī).
  const byDay = {};
  subscriptions.forEach((sub) => {
    let due = fromISO(nextPaymentISO(sub));
    let guard = 0;
    while (due < firstDay && guard < 24) {
      due = new Date(due.getFullYear(), due.getMonth() + (sub.cycle === 'yearly' ? 12 : 1), due.getDate());
      guard += 1;
    }
    if (due.getFullYear() === year && due.getMonth() === month) {
      const iso = toISO(due);
      byDay[iso] = byDay[iso] || [];
      byDay[iso].push(sub);
    }
  });

  const paymentDays = Object.keys(byDay).sort();
  const selectedItems = selected ? byDay[selected] || [] : [];

  // Mēneša kopsumma: tas, kas šajā mēnesī tiešām tiks norakstīts.
  const monthTotal = roundCents(
    paymentDays.flatMap((iso) => byDay[iso]).reduce((sum, sub) => sum + chargeAmount(sub), 0),
  );

  // Punkta krāsa: pakalpojuma zīmols, citādi kategorijas krāsa.
  function dotColor(sub) {
    return catalogById[sub.catalogId]?.color || CATEGORY_COLORS[sub.category] || FALLBACK_DOT;
  }

  // Otrs uzsitiens pa to pašu dienu izvēli noņem.
  function pickDay(iso) {
    setSelected((current) => (current === iso ? null : iso));
  }

  // Mainot mēnesi, izvēle tiek noņemta — citādi saraksts rādītu citu mēnesi.
  function goToMonth(delta) {
    setCursor(new Date(year, month + delta, 1));
    setSelected(null);
  }

  // Režģis pa nedēļām, sākot ar pirmdienu.
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <>
      <header className="hero stretch">
        <div className="hero-bar">
          <h1 className="hero-title">Calendar</h1>
          <Bell variant="hero-action" />
        </div>

        <div className="cal-stack">
          <div className="month-switch">
            <button
              type="button"
              className="month-nav"
              onClick={() => goToMonth(-1)}
              aria-label="Previous month"
            ><Icon name="chevron-right" flip /></button>
            <div className="month-label">
              <b>{MONTHS[month]} {year}</b>
              <span>{formatMoney(monthTotal)} total</span>
            </div>
            <button
              type="button"
              className="month-nav"
              onClick={() => goToMonth(1)}
              aria-label="Next month"
            ><Icon name="chevron-right" /></button>
          </div>

          <div className="cal-card">
            <div className="cal-row">
              {WEEKDAYS_SHORT.map((day) => (
                <div key={day} className="cal-weekday">{day}</div>
              ))}
            </div>
            {weeks.map((week, weekIndex) => (
              <div className="cal-row" key={`w${weekIndex}`}>
                {week.map((day, dayIndex) => {
                  if (day === null) return <div className="cal-day" key={`b${weekIndex}-${dayIndex}`} />;
                  const iso = toISO(new Date(year, month, day));
                  const items = byDay[iso] || [];
                  const classes = ['cal-day'];
                  if (items.length) classes.push('has');
                  if (iso === toISO(today)) classes.push('today');
                  if (iso === selected) classes.push('selected');
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={classes.join(' ')}
                      onClick={() => pickDay(iso)}
                      aria-pressed={iso === selected}
                      aria-label={`${MONTHS[month]} ${day}${items.length ? `, ${items.length} payment${items.length > 1 ? 's' : ''}` : ', no payments'}`}
                    >
                      <span className="cal-num">{day}</span>
                      <span className="cal-dots" aria-hidden="true">
                        {items.slice(0, 3).map((sub) => (
                          <span key={sub.id} className="cal-dot" style={{ background: dotColor(sub) }} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="content below-hero">
        <div className="list-head">
          <h2>{selected ? formatDateWithWeekday(selected) : `${MONTHS[month]} payments`}</h2>
          {selected && (
            <button type="button" className="list-sort" onClick={() => setSelected(null)}>
              All of {MONTHS[month]}
            </button>
          )}
        </div>

        {selected ? (
          selectedItems.length === 0 ? (
            <div className="empty-card">
              <span className="empty-badge"><Icon name="calendar" size={28} /></span>
              <div className="empty-text">
                <p className="empty-title">Nothing due on this day</p>
                <p className="empty-sub">Days with a dot have a payment.</p>
              </div>
            </div>
          ) : (
            <div className="card-list">
              {selectedItems.map((sub) => (
                <SubscriptionRow key={sub.id} subscription={sub} />
              ))}
            </div>
          )
        ) : paymentDays.length === 0 ? (
          <div className="empty-card">
            <span className="empty-badge"><Icon name="calendar" size={28} /></span>
            <div className="empty-text">
              <p className="empty-title">Nothing due in {MONTHS[month]}</p>
              <p className="empty-sub">Use the arrows above to look at another month.</p>
            </div>
          </div>
        ) : (
          <div className="agenda">
            {paymentDays.map((iso) => {
              const items = byDay[iso];
              const dayTotal = roundCents(items.reduce((sum, sub) => sum + chargeAmount(sub), 0));
              return (
                <section key={iso} className="agenda-day">
                  <h3 className="agenda-date">
                    {formatDateWithWeekday(iso)}
                    {/* Dienas kopsumma ir jēgpilna tikai tad, ja maksājumu ir vairāki —
                        citādi tā tikai atkārto rindu zemāk. */}
                    {items.length > 1 && <span>{formatMoney(dayTotal)}</span>}
                  </h3>
                  <div className="card-list">
                    {items.map((sub) => (
                      <SubscriptionRow key={sub.id} subscription={sub} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
