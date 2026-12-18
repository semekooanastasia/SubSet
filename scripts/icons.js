// Ģenerē lietotnes ikonas no zīmola zīmes: npm run icons
//
// Zīme ir tā pati, kas saskarnē (.brand-dot globals.css): aplis ar izgriezumu,
// pagriezts par -30 grādiem. Te tā ir balta uz zīmola gradienta — tāpat kā
// ieejas ekrānā, lai ikona un pirmais ekrāns izskatītos pēc vienas lietotnes.
//
// Ikonas tiek ģenerētas, nevis zīmētas ar roku, lai, mainoties zīmola krāsai,
// nav jālabo pieci faili. PNG nonāk repozitorijā: `sharp` nāk līdzi Next.js un
// var pazust, tāpēc būvējums uz to nepaļaujas.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const FROM = '#4b36e0';   // --hero-from
const TO = '#291d7a';     // --hero-to

// `inset` ir brīvā mala ap zīmi daļās no malas. Maskējamai ikonai tā ir lielāka:
// Android ikonu apgriež apaļu vai stūrainu pēc savas izvēles, un zīmei jāpaliek
// drošajā laukumā, citādi tai nogriež malu.
function markup(size, inset) {
  const r = size * (0.5 - inset);
  const stroke = size * 0.085;
  const circumference = 2 * Math.PI * r;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="${FROM}"/>
      <stop offset="1" stop-color="${TO}"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#g)"/>
  <circle
    cx="${size / 2}" cy="${size / 2}" r="${r}"
    fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="butt"
    stroke-dasharray="${circumference * 0.75} ${circumference * 0.25}"
    transform="rotate(-30 ${size / 2} ${size / 2})"/>
</svg>`;
}

const FILES = [
  { name: 'icon-192.png', size: 192, inset: 0.26 },
  { name: 'icon-512.png', size: 512, inset: 0.26 },
  // Maskējamai versijai zīme ir mazāka: Android apgriež līdz 80% no malas.
  { name: 'icon-maskable-512.png', size: 512, inset: 0.33 },
  { name: 'apple-touch-icon.png', size: 180, inset: 0.26 },
];

await mkdir('public/app-icons', { recursive: true });
for (const file of FILES) {
  await sharp(Buffer.from(markup(file.size, file.inset)))
    .png()
    .toFile(`public/app-icons/${file.name}`);
  console.log(`public/app-icons/${file.name}  ${file.size}x${file.size}`);
}
