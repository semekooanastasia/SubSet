// Pakalpojumu logotipi no K2 prototipa (Figma komponente "Service logo", mezgls 5:35).
// `scale` ir glifa daļa no plāksnītes malas — tā pati proporcija, kas prototipā (44 px plāksnīte).
// Augstums netiek uzdots: to nosaka pats attēls, lai proporcijas nesabojātos.
export const SERVICE_LOGOS = {
  netflix: { file: '/logos/netflix.svg', background: '#000000', scale: 26 / 44 },
  spotify: { file: '/logos/spotify.svg', background: '#000000', scale: 30 / 44 },
  // Maketā YouTube plāksnīte ir balta bez maliņas (Figma 100:2085).
  youtube: { file: '/logos/youtube.svg', background: '#ffffff', scale: 30 / 44 },
  icloud: { file: '/logos/icloud.svg', background: 'linear-gradient(#4fa9fa, #1c6fe3)', scale: 28 / 44 },
  duolingo: { file: '/logos/duolingo.svg', background: '#ffffff', scale: 1 },
  wolt: { file: '/logos/wolt.png', background: '#ffffff', scale: 1, border: true },
  chatgpt: { file: '/logos/chatgpt.svg', background: '#000000', scale: 28 / 44 },
  disney: { file: '/logos/disney.svg', background: 'linear-gradient(#0b1a4f, #1a3e9e)', scale: 36 / 44 },
  applemusic: { file: '/logos/applemusic.svg', background: '#ffffff', scale: 1 },
};

// Neitrāls glifs, kad nosaukuma vēl nav (piemēram, manuālās formas priekšskatījumā).
export const BLANK_LOGO = { file: '/logos/custom.svg', background: 'var(--surface-2)', scale: 22 / 44, tint: true };

// Sporta klubiem kataloga nav, bet prototipā tiem ir savs glifs. Tas nav zīmola
// logotips, tāpēc krāsu ņem no tēmas (`tint`) — citādi tumšajā režīmā tas pazūd.
const SPORTS_LOGO = { file: '/logos/myfitness.svg', background: 'var(--surface-2)', scale: 24 / 44, tint: true };

// Logotips pakalpojumam vai `null`, ja tāda nav — tad tiek rādīta monogramma.
export function logoFor(catalogId, category) {
  if (catalogId && SERVICE_LOGOS[catalogId]) return SERVICE_LOGOS[catalogId];
  if (category === 'Sports') return SPORTS_LOGO;
  return null;
}

// ---------- Zīmola krāsa detaļu ekrāna galvai (S-10) ----------
// Maketā Netflix galva ir #e50914 -> #91050c, t.i. zīmola krāsa un tā pati
// krāsa aptuveni 63 % spilgtumā. Kastomam abonementam zīmola nav — tad paliek
// lietotnes violetais gradients.
const DARKEN = 0.63;

function parseHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb) {
  return `#${rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;
}

function channelToLinear(value) {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

// Relatīvais spilgtums pēc WCAG.
function luminance([r, g, b]) {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

function contrastWithWhite(rgb) {
  return 1.05 / (luminance(rgb) + 0.05);
}

// Gradients no zīmola krāsas. Spilgtas krāsas (piem., Duolingo zaļā) tiek
// tumšinātas, līdz balts teksts uz tām sasniedz WCAG 3:1 lielam tekstam.
export function brandGradient(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  let top = rgb;
  for (let step = 0; step < 40 && contrastWithWhite(top) < 3; step += 1) {
    top = top.map((c) => c * 0.94);
  }
  return { from: toHex(top), to: toHex(top.map((c) => c * DARKEN)) };
}
