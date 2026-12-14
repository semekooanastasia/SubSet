'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createSubscription, deleteSubscription, fetchSubscriptions, updateSubscription,
} from '../../lib/api/subscriptions.js';
import { fetchCatalog } from '../../lib/api/catalog.js';
import { toApiError } from '../../lib/api/errors.js';
import { nextPaymentISO, todayISO } from '../../lib/domain/dates.js';
import {
  loadNotified, loadSettings, markNotified, saveSettings,
} from '../../lib/settings.js';
import { clearScheduled, scheduleNotifications } from '../../lib/notifications.js';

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
  const [settings, setSettings] = useState(loadSettings);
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
    saveSettings(settings);
    document.documentElement.dataset.theme = settings.theme;
  }, [settings]);

  // Šeit atgādinājumi tiešām tiek ieplānoti: agrāk `scheduleNotifications`
  // nesauca neviens, tāpēc iestatījumi bija, bet paziņojumi nekad nepienāca.
  useEffect(() => {
    if (status !== 'ready') return undefined;
    scheduleNotifications(
      subscriptions,
      settings,
      loadNotified(),
      (key) => markNotified(key, todayISO()),
    );
    return clearScheduled;
  }, [status, subscriptions, settings]);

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
    draft,
    setDraft,
    reload: () => load(),
    add,
    addMany,
    update,
    remove,
  }), [status, error, subscriptions, sorted, catalog, settings, draft, load, add, addMany, update, remove]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
