'use client';

// Kolonnu diagramma nākamajiem mēnešiem (S-14).
// Maksājumi notiek reizi mēnesī, tāpēc kolonnas, nevis līnija: starp diviem
// mēnešiem nekā nav, un līnija solītu nepastāvošas starpvērtības.
//
// Vērtība stāv pie ass kreisajā malā, tieši pretī punktētajai līnijai, kas
// iet pa augstākās kolonnas galu — tā redzams, ko nozīmē kolonnas augstums.
// Nulle pie pamatlīnijas nav jāraksta: pamatlīnija pati ir nulle.
//
// Ja postenim ir href, kolonna ir saite uz mēneša ekrānu: diagramma pasaka
// summu, bet ne to, kurš abonements to izmainīja. Tad plotam ir "group", nevis
// "img" — citādi ekrānlasītājs saites iekšpusē neredzētu.
import Link from 'next/link';

export default function Columns({ items = [], formatValue, label }) {
  const max = Math.max(...items.map((item) => item.value), 0.01);
  const linked = items.some((item) => item.href);

  return (
    <div className="columns">
      <span className="columns-axis">{formatValue(max)}</span>

      <div className="columns-plot" role={linked ? 'group' : 'img'} aria-label={label}>
        {items.map((item) => {
          const bar = (
            <span
              className={`column-bar${item.muted ? ' is-muted' : ''}`}
              style={{ height: `${Math.max((item.value / max) * 100, 2)}%` }}
            />
          );

          if (!item.href) return <div className="column" key={item.key}>{bar}</div>;

          return (
            <Link
              className="column"
              key={item.key}
              href={item.href}
              aria-label={`${item.label}, ${formatValue(item.value)}, open`}
            >
              {bar}
            </Link>
          );
        })}
      </div>

      <div className="columns-labels" aria-hidden="true">
        {items.map((item) => (
          <span key={item.key}>{item.label}</span>
        ))}
      </div>
    </div>
  );
}
