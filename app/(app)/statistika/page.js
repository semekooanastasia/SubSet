'use client';

// S-14: izdevumu sadalījums pa kategorijām.
import { useStore } from '../../../components/providers/StoreProvider.js';
import TopBar from '../../../components/ui/TopBar.js';
import StatsView from '../../../components/StatsView.js';
import StatsEmpty from '../../../components/states/StatsEmpty.js';
import LoadingState from '../../../components/states/LoadingState.js';
import ErrorState from '../../../components/states/ErrorState.js';

export default function StatistikaPage() {
  const { status, error, subscriptions, reload } = useStore();

  // Gatavajā skatā galvu zīmē pats skats (gradients aiz riņķa diagrammas).
  if (status === 'ready') {
    return subscriptions.length === 0 ? <StatsEmpty /> : <StatsView subscriptions={subscriptions} />;
  }

  return (
    <>
      <TopBar title="Analytics" />
      <div className="content">
        {status === 'loading' && <LoadingState />}
        {status === 'error' && <ErrorState error={error} onRetry={reload} />}
      </div>
    </>
  );
}
