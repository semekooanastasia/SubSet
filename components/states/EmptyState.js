import ServiceIcon from '../ui/ServiceIcon.js';

// S-04B: tukšais stāvoklis sākuma ekrānā (Figma 100:2514).
// Darbības paliek galvas ātrajās pogās, tāpēc kartītē pogu nav.
export default function EmptyState() {
  return (
    <div className="empty-card">
      <div className="empty-logos" aria-hidden="true">
        <ServiceIcon catalogId="spotify" />
        <ServiceIcon catalogId="netflix" />
        <ServiceIcon catalogId="icloud" />
      </div>
      <div className="empty-text">
        <p className="empty-title">Your plans will appear here</p>
        <p className="empty-sub">
          Add a subscription above. We’ll remind you 2 days before each charge.
        </p>
      </div>
    </div>
  );
}
