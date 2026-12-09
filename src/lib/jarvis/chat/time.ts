/* Utilità di data e ora condivise da server e client. Tutto in ora locale. */

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 570 → "09:30". */
export function fmtMinutes(min: number): string {
  return `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
}

export function fmtRange(start: number, end: number): string {
  return `${fmtMinutes(start)}–${fmtMinutes(end)}`;
}

/** Data locale AAAA-MM-GG, con scarto in giorni da oggi. */
export function isoDate(offsetDays = 0, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MESI = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "oggi", "domani", "ieri" oppure "giovedì 10 dicembre". */
export function fmtDateHuman(iso: string, now: Date = new Date()): string {
  const today = isoDate(0, now);
  if (iso === today) return "oggi";
  if (iso === isoDate(1, now)) return "domani";
  if (iso === isoDate(-1, now)) return "ieri";
  const d = parseIso(iso);
  return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}
