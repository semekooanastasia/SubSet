'use client';

// Atgādinājuma laika izvēle. Agrāk visas četras iespējas stāvēja iestatījumu
// ekrānā un aizņēma pusi no tā; tagad ekrānā ir viena rinda ar pašreizējo
// vērtību, bet izvēle atveras loksnē — tāpat kā kategoriju loksne.
export default function ReminderSheet({ options, value, onPick, onClose }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-label="When to remind you"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grabber" />
        <div className="sheet-head">
          <h2>Remind me</h2>
          <button type="button" className="btn-link" onClick={onClose}>Close</button>
        </div>

        <p className="sheet-lead">Before each payment is taken.</p>

        <div className="info-list">
          {options.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`radio-row ${value === item.value ? 'on' : ''}`.trim()}
              onClick={() => onPick(item.value)}
              aria-pressed={value === item.value}
            >
              <span className="radio-mark" aria-hidden="true" />
              {item.label}{item.hint ? ` (${item.hint})` : ''}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
