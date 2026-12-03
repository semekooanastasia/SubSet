'use client';

// S-05M: manuāla pievienošana.
import { useRouter } from 'next/navigation';
import { useStore } from '../../../../components/providers/StoreProvider.js';
import TopBar from '../../../../components/ui/TopBar.js';
import SubscriptionForm from '../../../../components/SubscriptionForm.js';

export default function ManualiPage() {
  const router = useRouter();
  const { setDraft } = useStore();

  return (
    <>
      <TopBar title="Custom plan" back />
      <div className="content">
        <SubscriptionForm
          initial={{ name: '', category: 'Other', cycle: 'monthly', nextPayment: '' }}
          submitLabel="Continue"
          onSubmit={(values) => {
            setDraft(values);
            router.push('/pievienot/parskats');
          }}
        />
      </div>
    </>
  );
}
