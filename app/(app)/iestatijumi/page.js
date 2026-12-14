'use client';

// S-12: iestatījumi un paziņojumi.
// Bankas izraksta imports šeit vairs nav rindas — to atver ātrā darbība
// "Bank import" sākuma ekrānā (/iestatijumi?imports=1).
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStore } from '../../../components/providers/StoreProvider.js';
import TopBar from '../../../components/ui/TopBar.js';
import Icon from '../../../components/ui/Icon.js';
import ImportSheet from '../../../components/ImportSheet.js';
import ConfirmModal from '../../../components/ConfirmModal.js';
import { clearSession, getUser } from '../../../lib/session.js';
import { BASE_URL } from '../../../lib/api/client.js';
import {
  notificationsBlocked, notificationsSupported, permissionGranted, requestPermission,
} from '../../../lib/notifications.js';

const REMINDERS = [
  { value: 1, label: '1 day before' },
  { value: 2, label: '2 days before', hint: 'recommended' },
  { value: 3, label: '3 days before' },
  { value: 7, label: '1 week before' },
];

export default function IestatijumiPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { catalog, addMany, settings, setSettings } = useStore();
  const [importing, setImporting] = useState(params.get('imports') === '1');
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(false);

  // Sistēmas līmeņa aizliegumu var pamanīt tikai pārlūkā, pēc montāžas.
  useEffect(() => { setBlocked(notificationsBlocked()); }, []);

  async function toggleNotifications() {
    if (settings.notificationsEnabled) {
      setSettings({ ...settings, notificationsEnabled: false });
      return;
    }
    if (!notificationsSupported()) {
      setNotice('This device does not support local notifications.');
      return;
    }
    const granted = permissionGranted() || await requestPermission();
    if (!granted) {
      setBlocked(notificationsBlocked());
      setNotice('Notifications are blocked in your device settings.');
      return;
    }
    setNotice('');
    setSettings({ ...settings, notificationsEnabled: true });
  }

  const user = getUser();

  return (
    <>
      <TopBar title="Settings" />

      <div className="content">
        <section className="settings-section">
          <h2 className="settings-title">Profile</h2>
          <div className="info-list">
            <div className="info-row"><span>Name</span><span>{user?.name || '—'}</span></div>
            <div className="info-row"><span>Email</span><span>{user?.email || '—'}</span></div>
          </div>
        </section>

        <section className="settings-section">
          <h2 className="settings-title">Notifications</h2>
          {blocked && (
            <div className="warn-card" role="status">
              <Icon name="info" size={20} />
              <div>
                <p className="warn-title">Notifications are turned off for this site</p>
                <p className="warn-text">
                  SubSet can’t remind you. Allow notifications in your browser or
                  device settings, then turn the switch on again.
                </p>
              </div>
            </div>
          )}
          <div className="info-list">
            <div className="info-row">
              <span className="row-label">
                Payment reminders
                <span className="row-sub">Local notifications — they work without internet.</span>
              </span>
              <button
                type="button"
                className={`switch ${settings.notificationsEnabled ? 'on' : ''}`}
                onClick={toggleNotifications}
                role="switch"
                aria-checked={settings.notificationsEnabled}
                aria-label="Payment reminders"
              />
            </div>
            {REMINDERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`radio-row ${settings.reminderDays === item.value ? 'on' : ''}`.trim()}
                onClick={() => setSettings({ ...settings, reminderDays: item.value })}
                disabled={!settings.notificationsEnabled}
                aria-pressed={settings.reminderDays === item.value}
              >
                <span className="radio-mark" aria-hidden="true" />
                {item.label}{item.hint ? ` (${item.hint})` : ''}
              </button>
            ))}
          </div>
          {notice && <p className="error">{notice}</p>}
        </section>

        <section className="settings-section">
          <h2 className="settings-title">Appearance</h2>
          <div className="info-list">
            <div className="info-row">
              <span>Dark mode</span>
              <button
                type="button"
                className={`switch ${settings.theme === 'dark' ? 'on' : ''}`}
                onClick={() => setSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                role="switch"
                aria-checked={settings.theme === 'dark'}
                aria-label="Dark mode"
              />
            </div>
          </div>
        </section>

        <section className="settings-section">
          <h2 className="settings-title">Account</h2>
          <div className="info-list">
            <button type="button" className="info-row as-button" onClick={() => setSigningOut(true)}>
              <span className="danger">Sign out</span><Icon name="chevron-right" size={20} className="muted" />
            </button>
            <div className="info-row"><span>Server</span><span className="muted mono">{BASE_URL}</span></div>
          </div>
        </section>
      </div>

      {importing && (
        <ImportSheet
          catalog={catalog}
          onClose={() => setImporting(false)}
          onImport={async (items) => {
            await addMany(items.map((item) => ({
              catalogId: item.catalogId,
              name: item.name,
              amount: item.amount,
              cycle: 'monthly',
              category: item.category,
              nextPayment: item.date,
            })));
            setImporting(false);
            router.push('/sakums');
          }}
        />
      )}

      {signingOut && (
        <ConfirmModal
          title="Sign out?"
          message="Your data stays on the server — you can sign back in with the same email."
          confirmLabel="Sign out"
          onCancel={() => setSigningOut(false)}
          onConfirm={() => { clearSession(); router.replace('/ieeja'); }}
        />
      )}
    </>
  );
}
