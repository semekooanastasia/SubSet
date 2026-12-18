// Laika joslas. Lietotne rēķina atgādinājuma brīdi pēc ierīces vietējā laika
// (`lib/domain/dates.js`, REMINDER_HOUR = 9). Serveris stāv citur un var
// strādāt pavisam citā joslā, tāpēc tam katra lietotāja josla ir jāzina un
// "pulksten 9 no rīta" jāizrēķina tieši tajā.

const FALLBACK = 'Europe/Riga';

export function isValidTimeZone(timeZone) {
  if (!timeZone || typeof timeZone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

// Nederīga josla nav iemesls pazaudēt paziņojumu: tad tiek lietota projekta
// mājas josla, un cilvēks saņem ziņu, varbūt dažas stundas garām.
export function safeTimeZone(timeZone) {
  return isValidTimeZone(timeZone) ? timeZone : FALLBACK;
}

const PARTS = {
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
};

function partsIn(timeZone, instant) {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone, ...PARTS });
  const found = Object.fromEntries(
    formatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return {
    year: Number(found.year),
    month: Number(found.month),
    day: Number(found.day),
    // Dažas vides pusnakti raksta kā "24", nevis "00".
    hour: Number(found.hour) % 24,
    minute: Number(found.minute),
    second: Number(found.second),
  };
}

// Cik josla tobrīd atšķiras no UTC, milisekundēs.
function offsetAt(timeZone, utcMillis) {
  const p = partsIn(timeZone, new Date(utcMillis));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMillis;
}

// Kurš datums šobrīd ir cilvēkam, nevis serverim. Pēc tā tiek rēķināts
// "pēc cik dienām" — un tas var atšķirties par veselu dienu.
export function localDateISO(timeZone, instant = new Date()) {
  const p = partsIn(safeTimeZone(timeZone), instant);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

// Datums kā Date objekts ar servera pusnakti: `lib/domain/dates.js` no tā ņem
// tikai gadu, mēnesi un dienu, tāpēc dienu skaits sanāk pareizs.
export function localDateObject(timeZone, instant = new Date()) {
  const [year, month, day] = localDateISO(timeZone, instant).split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function shiftDays(isoDate, days) {
  const [year, month, day] = String(isoDate).split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + Number(days)));
  return shifted.toISOString().slice(0, 10);
}

// Brīdis, kad norādītajā joslā konkrētajā datumā ir norādītā stunda.
//
// Divi soļi, nevis viens: nobīde tiek ņemta tajā brīdī, kas tikko izrēķināts,
// un pulksteņa pārlikšanas naktī pirmais minējums var pakrist blakus. Otrais
// solis to izlabo.
export function zonedInstant(isoDate, hour, timeZone) {
  const zone = safeTimeZone(timeZone);
  const [year, month, day] = String(isoDate).split('-').map(Number);
  const naive = Date.UTC(year, month - 1, day, hour);

  let millis = naive - offsetAt(zone, naive);
  millis = naive - offsetAt(zone, millis);

  return new Date(millis);
}
