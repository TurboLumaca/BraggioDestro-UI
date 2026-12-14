/*
  Date delle schermate di sezione. «Oggi» è la data vera, come nella chat.

  I dati demo sono stati scritti come se oggi fosse il 03/12/2026. Per
  restare credibili ogni giorno, le loro date si riportano alla data vera
  in due modi:
  · at("16/12/2026") per le date legate a un giorno (riunioni, consegne,
    fatture, spese, polizze): si spostano di tanti giorni quanti separano
    il 03/12/2026 da oggi, quindi restano alla stessa distanza da oggi;
  · monthly(16) per le scadenze che cadono sempre nello stesso giorno del
    mese (F24 il 16, affitti il 15, compenso a fine mese): prossima
    occorrenza da oggi, oppure k mesi prima o dopo con monthly(16, k).
*/

const DAY_MS = 86_400_000;
const WRITTEN_ON = new Date(2026, 11, 3);

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Oggi a mezzanotte locale. */
export const TODAY = startOfToday();

/** Giorni tra il giorno in cui sono stati scritti i dati demo e oggi. */
const SHIFT_DAYS = Math.round((TODAY.getTime() - WRITTEN_ON.getTime()) / DAY_MS);

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Date → "GG/MM/AAAA". */
export function fmtIt(d: Date): string {
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "GG/MM/AAAA" → Date a mezzanotte locale. */
export function parseIt(d: string): Date {
  const [g, m, a] = d.split("/").map(Number);
  return new Date(a, m - 1, g);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Giorno del mese limitato alla lunghezza del mese (31 → 28 a febbraio). */
function clampedDate(year: number, month: number, day: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

/** Oggi come "GG/MM/AAAA". */
export const TODAY_IT = fmtIt(TODAY);

/** Data scritta per lo scenario del 03/12/2026, riportata alla stessa distanza da oggi. */
export function at(written: string): string {
  return fmtIt(addDays(parseIt(written), SHIFT_DAYS));
}

/** Come at(), ma se la data cade di sabato o domenica passa al lunedì: per riunioni e lezioni. */
export function atWorkday(written: string): string {
  const d = addDays(parseIt(written), SHIFT_DAYS);
  const wd = d.getDay();
  return fmtIt(wd === 6 ? addDays(d, 2) : wd === 0 ? addDays(d, 1) : d);
}

/** Oggi più n giorni, come "GG/MM/AAAA". */
export function fromToday(n: number): string {
  return fmtIt(addDays(TODAY, n));
}

/**
  Scadenza mensile nel giorno `day` (31 = fine mese): la prossima da oggi
  compreso (o da `from`), oppure k mesi dopo (k > 0) o prima (k < 0).
*/
export function monthly(day: number, k = 0, from: string = TODAY_IT): string {
  const start = parseIt(from);
  const y = start.getFullYear();
  const m = start.getMonth();
  const thisMonth = clampedDate(y, m, day);
  const base = thisMonth.getTime() >= start.getTime() ? m : m + 1;
  return fmtIt(clampedDate(y, base + k, day));
}

/** Una data GG/MM/AAAA spostata di n giorni. */
export function plusDays(d: string, n: number): string {
  return fmtIt(addDays(parseIt(d), n));
}

/** Il giorno `day` del mese di `ref` spostato di k mesi (31 = fine mese). */
export function dayInMonth(ref: string, k: number, day: number): string {
  const dt = parseIt(ref);
  return fmtIt(clampedDate(dt.getFullYear(), dt.getMonth() + k, day));
}

export const MONTH_NAMES = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const WEEKDAYS = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];

/** Nome del mese di una data GG/MM/AAAA, spostato di k mesi: "novembre". */
export function monthName(d: string, k = 0): string {
  const dt = parseIt(d);
  return MONTH_NAMES[(((dt.getMonth() + k) % 12) + 12) % 12];
}

/** Mese e anno di una data GG/MM/AAAA, spostati di k mesi: "novembre 2026". */
export function monthYear(d: string, k = 0): string {
  const dt = parseIt(d);
  const x = new Date(dt.getFullYear(), dt.getMonth() + k, 1);
  return `${MONTH_NAMES[x.getMonth()]} ${x.getFullYear()}`;
}

/** Giorni da oggi (negativi se già passata). */
export function daysUntil(d: string): number {
  return Math.round((parseIt(d).getTime() - TODAY.getTime()) / DAY_MS);
}

/** "oggi", "domani", "tra 13 giorni", "2 giorni fa". */
export function relDays(n: number): string {
  if (n === 0) return "oggi";
  if (n === 1) return "domani";
  if (n === -1) return "ieri";
  return n > 0 ? `tra ${n} giorni` : `${-n} giorni fa`;
}

/** "giovedì 4 dicembre" per una data GG/MM/AAAA. */
export function longDay(d: string): string {
  const dt = parseIt(d);
  return `${WEEKDAYS[dt.getDay()]} ${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]}`;
}

/** "Oggi", "Domani", il giorno della settimana entro sei giorni, altrimenti "GG/MM". */
export function dayLabel(d: string): string {
  const n = daysUntil(d);
  if (n === 0) return "Oggi";
  if (n === 1) return "Domani";
  if (n > 1 && n < 7) {
    const w = WEEKDAYS[parseIt(d).getDay()];
    return w[0].toUpperCase() + w.slice(1);
  }
  return shortDay(d);
}

/** "12 gennaio" per una data GG/MM/AAAA. */
export function dayMonth(d: string): string {
  const dt = parseIt(d);
  return `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]}`;
}

/** "16/12" da "16/12/2026". */
export function shortDay(d: string): string {
  return d.slice(0, 5);
}
