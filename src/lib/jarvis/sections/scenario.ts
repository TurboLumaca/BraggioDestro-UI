/*
  Utilità di data per le schermate di sezione. Lo scenario del mockup è
  fermo al 03/12/2026: i giorni residui si contano da lì, non
  dall'orologio del browser, così le cifre restano coerenti con data.ts.
*/

export const SCENARIO_TODAY = new Date(2026, 11, 3);

/** "GG/MM/AAAA" → Date a mezzanotte locale. */
export function parseIt(d: string): Date {
  const [g, m, a] = d.split("/").map(Number);
  return new Date(a, m - 1, g);
}

/** Giorni da oggi (negativi se già passata). */
export function daysUntil(d: string): number {
  return Math.round((parseIt(d).getTime() - SCENARIO_TODAY.getTime()) / 86_400_000);
}

/** "oggi", "domani", "tra 13 giorni", "2 giorni fa". */
export function relDays(n: number): string {
  if (n === 0) return "oggi";
  if (n === 1) return "domani";
  if (n === -1) return "ieri";
  return n > 0 ? `tra ${n} giorni` : `${-n} giorni fa`;
}

const WEEKDAYS = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

/** "giovedì 4 dicembre" per una data GG/MM/AAAA. */
export function longDay(d: string): string {
  const dt = parseIt(d);
  return `${WEEKDAYS[dt.getDay()]} ${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
}

/** "04/12" da "04/12/2026". */
export function shortDay(d: string): string {
  return d.slice(0, 5);
}
