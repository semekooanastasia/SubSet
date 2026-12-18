import Link from 'next/link';
import TopBar from '../ui/TopBar.js';
import Icon from '../ui/Icon.js';
import Bell from '../ui/Bell.js';

// S-14 tukšais stāvoklis: bez abonementiem nav ko sadalīt pa kategorijām.
export default function StatsEmpty() {
  return (
    <>
      <TopBar
        title="Analytics"
        action={(
          <Bell />
        )}
      />

      <div className="content">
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
