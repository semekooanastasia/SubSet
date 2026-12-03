import Link from 'next/link';
import Icon from '../ui/Icon.js';

// S-14 tukšais stāvoklis: bez abonementiem riņķa diagrammai nav ko rādīt.
export default function StatsEmpty() {
  return (
    <>
      <header className="hero">
        <div className="hero-bar">
          <h1 className="hero-title">Analytics</h1>
          <Link className="hero-action" href="/iestatijumi" aria-label="Notifications">
            <Icon name="bell" />
            <span className="dot" />
          </Link>
        </div>
      </header>

      <div className="content below-hero">
        <div className="empty-card">
          <span className="empty-badge"><Icon name="pie-chart" size={28} /></span>
          <div className="empty-text">
            <p className="empty-title">No analytics yet</p>
            <p className="empty-sub">
              Add a subscription and you’ll see how your spending splits across categories.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
