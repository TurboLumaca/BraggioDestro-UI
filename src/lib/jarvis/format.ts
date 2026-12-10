/* Formattazione italiana (SRS: importi euro 1.234,56 · date GG/MM/AAAA · orario Roma) */

const eur = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  /* Il locale it-IT non raggruppa i numeri a 4 cifre ("4290,00"): la SRS vuole 4.290,00. */
  useGrouping: "always",
});

const eurCompact = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
  useGrouping: "always",
});

const num = new Intl.NumberFormat("it-IT", { useGrouping: "always" });

export function fmtEUR(value: number): string {
  return eur.format(value);
}

export function fmtEURCompact(value: number): string {
  return eurCompact.format(value);
}

export function fmtNum(value: number): string {
  return num.format(value);
}

export function fmtPct(value: number, decimals = 0): string {
  return `${new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

/** GG/MM/AAAA su fuso Roma */
export function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Rome",
  }).format(d);
}

/** "3 dicembre" */
export function fmtDateLong(d: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Rome",
  }).format(d);
}

export function fmtWeekday(d: Date): string {
  return new Intl.DateTimeFormat("it-IT", { weekday: "long", timeZone: "Europe/Rome" }).format(d);
}

/** HH:MM su fuso Roma */
export function fmtTime(d: Date, timeZone = "Europe/Rome"): string {
  return new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(d);
}

export function fmtDateAndTime(d: Date): string {
  return `${fmtDate(d)} ${fmtTime(d)}`;
}

export function greeting(d: Date): string {
  const h = Number(
    new Intl.DateTimeFormat("it-IT", {
      hour: "2-digit",
      hour12: false,
      timeZone: "Europe/Rome",
    }).format(d),
  );
  if (h < 6) return "Buonanotte";
  if (h < 13) return "Buongiorno";
  if (h < 18) return "Buon pomeriggio";
  return "Buonasera";
}

/** Data odierna a mezzanotte sul fuso Roma (per i giorni residui). */
export function romeToday(): Date {
  const parts = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return new Date(get("year"), get("month") - 1, get("day"));
}

/** "+3.140,00 €" / "−310,00 €": variazione con segno esplicito. */
export function fmtEURSigned(value: number): string {
  return `${value >= 0 ? "+" : "−"}${fmtEUR(Math.abs(value))}`;
}
