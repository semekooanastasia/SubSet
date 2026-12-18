'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createSubscription, deleteSubscription, fetchSubscriptions, updateSubscription,
} from '../../lib/api/subscriptions.js';
import { fetchCatalog } from '../../lib/api/catalog.js';
import { fetchSettings, patchSettings } from '../../lib/api/settings.js';
import { getToken } from '../../lib/session.js';
import { toApiError } from '../../lib/api/errors.js';
import { nextPaymentISO, todayISO } from '../../lib/domain/dates.js';
import {
  loadNotified, loadSettings, markNotified, saveSettings,
} from '../../lib/settings.js';
import { clearScheduled, localRemindersNeeded, scheduleNotifications } from '../../lib/notifications.js';
import { hasPushSubscription } from '../../lib/push.js';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  // status: loading | error | ready  (tukšais stāvoklis = ready + items.length === 0)
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [catalog, setCatalog] = useState([]);
  // Iestatījumi dzīvo vienuviet: gan iestatījumu ekrāns, gan atgādinājumu
  // plānotājs lasa tos no šejienes, nevis katrs savu kopiju no localStorage.
  // Nolasa uzreiz, nevis efektā: citādi StrictMode dubultā montāža paspēj
  // ierakstīt noklusējumus pāri saglabātajiem.
  const [settings, setSettingsValue] = useState(loadSettings);
  // Pēdējā neizdevusies iestatījuma saglabāšana. Bez šī slēdzis pārlēktu
  // atpakaļ bez paskaidrojuma, un cilvēks domātu, ka salūza saskarne.
  const [settingsError, setSettingsError] = useState(null);
  // Vai atgādinājumus sūta serveris. Ja sūta, lokālais taimeris jāapklusina.
  const [pushActive, setPushActive] = useState(false);
  // Melnraksts no formas (S-06) uz pārskatu (S-07) un atpakaļ.
  const [draft, setDraft] = useState(null);

  const load = useCallback(async (signal) => {
    setStatus('loading');
    setError(null);
    try {
      const [items, catalogItems] = await Promise.all([
        fetchSubscriptions(signal),
        fetchCatalog(signal),
      ]);
      setSubscriptions(items);
      setCatalog(catalogItems);
      setStatus('ready');
    } catch (caught) {
      if (caught?.name === 'AbortError') return;
      setError(toApiError(caught));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    // Lokālā kopija paliek: tā ļauj uzzīmēt ekrānu uzreiz un strādāt bezsaistē.
    // Serveris ir noteicējs, bet tas atbild vēlāk nekā jāzīmē.
    saveSettings(settings);
    document.documentElement.dataset.theme = settings.theme;
  }, [settings]);

  // Servera vērtības pārraksta lokālās, tiklīdz tās pienāk. Bez marķiera nav ko
  // prasīt — cilvēks vēl nav pieteicies.
  useEffect(() => {
    if (!getToken()) return undefined;
    const controller = new AbortController();
    fetchSettings(controller.signal)
      .then((remote) => setSettingsValue((current) => ({ ...current, ...remote })))
      .catch(() => {
        /* serveris nesasniedzams: paliek lokālā kopija */
      });
    return () => controller.abort();
  }, []);

  // `theme` paliek ierīcē, pārējais aiziet uz serveri. Ja serveris nepieņem,
  // vērtība tiek atgriezta atpakaļ: rādīt "3 dienas", kamēr serveris sūta par
  // divām, būtu melošana cilvēkam acīs.
  const setSettings = useCallback((next) => {
    const previous = settings;
    const value = typeof next === 'function' ? next(previous) : next;
    setSettingsValue(value);

    const changes = {};
    if (value.reminderDays !== previous.reminderDays) changes.reminderDays = value.reminderDays;
    if (value.notificationsEnabled !== previous.notificationsEnabled) {
      changes.notificationsEnabled = value.notificationsEnabled;
    }
    if (!Object.keys(changes).length) return;

    setSettingsError(null);
    patchSettings(changes).catch((caught) => {
      setSettingsValue((current) => {
        const rolled = { ...current };
        for (const key of Object.keys(changes)) rolled[key] = previous[key];
        return rolled;
      });
      setSettingsError(toApiError(caught));
    });
  }, [settings]);

  const refreshPush = useCallback(async () => {
    setPushActive(await hasPushSubscription());
  }, []);

  useEffect(() => {
    refreshPush();
  }, [refreshPush, settings.notificationsEnabled]);

  // Šeit atgādinājumi tiešām tiek ieplānoti: agrāk `scheduleNotifications`
  // nesauca neviens, tāpēc iestatījumi bija, bet paziņojumi nekad nepienāca.
  //
  // Kad push strādā, lokālais taimeris tiek apturēts. Abi ņem tekstu no
  // `alertsFor`, tāpēc cilvēks ar atvērtu cilni redzētu divus vienādus
  // paziņojumus par vienu maksājumu. Serveris ir labākais no diviem: tas
  // aizsniedz arī aizvērtu lietotni.
  useEffect(() => {
    if (status !== 'ready' || !localRemindersNeeded(settings, pushActive)) {
      clearScheduled();
      return undefined;
    }
    scheduleNotifications(
      subscriptions,
      settings,
      loadNotified(),
      (key) => markNotified(key, todayISO()),
    );
    return clearScheduled;
  }, [status, subscriptions, settings, pushActive]);

  const add = useCallback(async (subscription) => {
    const created = await createSubscription(subscription);
    setSubscriptions((current) => [...current, created]);
    return created;
  }, []);

  const addMany = useCallback(async (items) => {
    const created = [];
    for (const item of items) {
      created.push(await createSubscription(item));
    }
    setSubscriptions((current) => [...current, ...created]);
    return created;
  }, []);

  const update = useCallback(async (id, changes) => {
    const updated = await updateSubscription(id, changes);
    setSubscriptions((current) => current.map((item) => (item.id === id ? updated : item)));
    return updated;
  }, []);

  const remove = useCallback(async (id) => {
    await deleteSubscription(id);
    setSubscriptions((current) => current.filter((item) => item.id !== id));
  }, []);

  const sorted = useMemo(
    () => [...subscriptions].sort((a, b) => nextPaymentISO(a).localeCompare(nextPaymentISO(b))),
    [subscriptions],
  );

  const value = useMemo(() => ({
    status,
    error,
    subscriptions,
    sorted,
    catalog,
    settings,
    setSettings,
    settingsError,
    refreshPush,
    draft,
    setDraft,
    reload: () => load(),
    add,
    addMany,
    update,
    remove,
  }), [
    status, error, subscriptions, sorted, catalog, settings, setSettings, settingsError, refreshPush,
    draft, load, add, addMany, update, remove,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
