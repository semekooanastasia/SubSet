// Lietotāja iestatījumi tiek glabāti lokāli ierīcē.
const KEY = 'subset.settings';
const NOTIFIED_KEY = 'subset.notified';

export const DEFAULT_SETTINGS = { reminderDays: 2, notificationsEnabled: false, theme: 'light' };

export function loadSettings() {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* lokālā atmiņa nav pieejama */
  }
}

// ---------- Jau nosūtītie atgādinājumi ----------
// Atslēga ir `${abonementa id}:${maksājuma datums}`, vērtība — datums. Bez šī
// katra lietotnes atvēršana rādītu to pašu atgādinājumu no jauna.

export function loadNotified() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(NOTIFIED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Vecie ieraksti tiek izmesti, lai atslēgu saraksts neaug bezgalīgi.
function prune(notified, todayISO) {
  return Object.fromEntries(
    Object.entries(notified).filter(([key]) => (key.split(':').pop() || '') >= todayISO),
  );
}

export function markNotified(key, todayISO) {
  if (typeof window === 'undefined') return;
  try {
    const next = prune({ ...loadNotified(), [key]: true }, todayISO);
    window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(next));
  } catch {
    /* lokālā atmiņa nav pieejama */
  }
}

// ---------- Aizvērtie paziņojumi ----------
// "Jā, paturēt" nozīmē: paldies, zinu. Atgādinājums pazūd no jaunajiem, bet
// pats maksājums paliek sarakstā "Coming up".
const DISMISSED_KEY = 'subset.dismissed';

export function loadDismissed() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveDismissed(dismissed) {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed));
  } catch {
    /* lokālā atmiņa nav pieejama */
  }
}
