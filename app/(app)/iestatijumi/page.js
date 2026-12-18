'use client';

// S-12: iestatījumi un paziņojumi.
// Izkārtojums pēc nozares parauga (Kraken, Lightyear, Buddy): augšā profils
// kā viens bloks, tad īsas sadaļas, katrā rindā ikona kreisajā malā, bet
// izvēles vērtība — labajā. Atgādinājuma laiks atveras loksnē, nevis stāv
// ekrānā kā četras rindas.
// Bankas izraksta imports šeit vairs nav: tam ir savs ekrāns /imports,
// ko atver ātrā darbība "Bank import" sākuma ekrānā.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useStore } from '../../../components/providers/StoreProvider.js';
import TopBar from '../../../components/ui/TopBar.js';
import Icon from '../../../components/ui/Icon.js';
import ConfirmModal from '../../../components/ConfirmModal.js';
import ReminderSheet from '../../../components/ui/ReminderSheet.js';
import { clearSession, getUser } from '../../../lib/session.js';
import {
  notificationsBlocked, notificationsSupported, permissionGranted, requestPermission,
} from '../../../lib/notifications.js';
import { disablePush, enablePush, pushSupported } from '../../../lib/push.js';

const REMINDERS = [
  { value: 1, label: '1 day before' },
  { value: 2, label: '2 days before', hint: 'recommended' },
  { value: 3, label: '3 days before' },
  { value: 7, label: '1 week before' },
];

export default function IestatijumiPage() {
  const router = useRouter();
  const { settings, setSettings, settingsError, refreshPush } = useStore();
  const [signingOut, setSigningOut] = useState(false);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [user, setUser] = useState(null);

  // Sistēmas līmeņa aizliegumu un profilu var nolasīt tikai pārlūkā.
  useEffect(() => {
    setBlocked(notificationsBlocked());
    setUser(getUser());
  }, []);

  async function toggleNotifications() {
    if (settings.notificationsEnabled) {
      setSettings({ ...settings, notificationsEnabled: false });
      // Serverim jāpārstāj sūtīt, nevis tikai lietotnei jāpārstāj rādīt.
      disablePush().then(refreshPush);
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

    // Push ir papildinājums: ar to atgādinājums atnāk arī ar aizvērtu cilni.
    // Ja neizdodas, slēdzis paliek ieslēgts un paliek lokālie paziņojumi.
    if (!pushSupported()) return;
    const result = await enablePush();
    // Glabātuvei jāuzzina, ka tagad sūta serveris: citādi paliek arī lokālais
    // taimeris un par vienu maksājumu atnāk divi paziņojumi.
    await refreshPush();
    if (result === 'unavailable') {
      setNotice('Reminders with the app closed are not available yet. You will get them while the app is open.');
    } else if (result === 'failed') {
      setNotice('Could not set up reminders for when the app is closed. You will get them while the app is open.');
    }
  }

  const reminder = REMINDERS.find((item) => item.value === settings.reminderDays) || REMINDERS[1];
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <>
      <TopBar title="Settings" />

      <div className="content spread">
        <div className="info-list">
          <div className="profile-row">
            <span className="avatar" aria-hidden="true">{initial}</span>
            <span className="profile-text">
              <span className="profile-name">{user?.name || '—'}</span>
              <span className="profile-email">{user?.email || '—'}</span>
            </span>
          </div>
          <Link className="set-row" href="/iestatijumi/parole">
            <span className="row-ic"><Icon name="lock" size={20} /></span>
            <span className="set-name">{user?.hasPassword ? 'Change password' : 'Set password'}</span>
            <Icon name="chevron-right" size={20} className="muted" />
          </Link>
        </div>

        <h2 className="section-title">Notifications</h2>
        {blocked && (
          <div className="warn-card" role="status">
            <Icon name="info" size={20} />
            <div>
              <p className="warn-title">Notifications are turned off for this site</p>
              <p className="warn-text">
                Allow them in your browser or device settings, then turn the switch on again.
              </p>
            </div>
          </div>
        )}
        <div className="info-list">
          <div className="set-row">
            <span className="row-ic"><Icon name="bell" size={20} /></span>
            <span className="row-label">
              Payment reminders
              <span className="row-sub">Also when the app is closed.</span>
            </span>
            <button
              type="button"
              className={`switch ${settings.notificationsEnabled ? 'on' : ''}`.trim()}
              onClick={toggleNotifications}
              role="switch"
              aria-checked={settings.notificationsEnabled}
              aria-label="Payment reminders"
            />
          </div>
          <button
            type="button"
            className="set-row"
            onClick={() => setPicking(true)}
            disabled={!settings.notificationsEnabled}
          >
            <span className="row-ic"><Icon name="calendar" size={20} /></span>
            <span className="set-name">Remind me</span>
            <span className="set-value">{reminder.label}</span>
            <Icon name="chevron-right" size={20} className="muted" />
          </button>
        </div>
        {notice && <p className="error">{notice}</p>}
        {settingsError && (
          <p className="error">
            The setting was not saved. ({settingsError.code})
          </p>
        )}

        <h2 className="section-title">Appearance</h2>
        <div className="info-list">
          <div className="set-row">
            <span className="row-ic"><Icon name="moon" size={20} /></span>
            <span className="set-name">Dark mode</span>
            <button
              type="button"
              className={`switch ${settings.theme === 'dark' ? 'on' : ''}`.trim()}
              onClick={() => setSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              role="switch"
              aria-checked={settings.theme === 'dark'}
              aria-label="Dark mode"
            />
          </div>
        </div>

        <div className="spacer" />

        <button
          type="button"
          className="btn btn-muted btn-block sign-out"
          onClick={() => setSigningOut(true)}
        >Sign out</button>
      </div>

      {picking && (
        <ReminderSheet
          options={REMINDERS}
          value={settings.reminderDays}
          onPick={(value) => { setSettings({ ...settings, reminderDays: value }); setPicking(false); }}
          onClose={() => setPicking(false)}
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
