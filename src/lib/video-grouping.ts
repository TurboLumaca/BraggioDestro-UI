export interface CompactDatePill {
  day: string;
  monthShort: string;
  year: string;
}

export interface VideoMonthGroup<T> {
  key: string;
  label: string;
  items: T[];
}

const MONTHS_FULL = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

const MONTHS_SHORT = ["GEN", "FEB", "MAR", "APR", "MAG", "GIU", "LUG", "AGO", "SET", "OTT", "NOV", "DIC"];

function parseDateIt(dateIt: string): { day: number; month: number; year: number } | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((dateIt || "").trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

export function formatCompactDatePill(dateIt: string): CompactDatePill {
  const parsed = parseDateIt(dateIt);
  if (!parsed) {
    return { day: "—", monthShort: "DATA", year: "" };
  }
  return {
    day: String(parsed.day).padStart(2, "0"),
    monthShort: MONTHS_SHORT[parsed.month - 1],
    year: String(parsed.year),
  };
}

export function groupVideosByMonthYear<T extends { date: string }>(videos: T[]): VideoMonthGroup<T>[] {
  const groups = new Map<string, VideoMonthGroup<T>>();

  for (const v of videos) {
    const parsed = parseDateIt(v.date);
    const key = parsed ? `${parsed.year}-${String(parsed.month).padStart(2, "0")}` : "other";
    const label = parsed ? `${MONTHS_FULL[parsed.month - 1]} ${parsed.year}` : "Altre registrazioni";
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(v);
    } else {
      groups.set(key, { key, label, items: [v] });
    }
  }

  return Array.from(groups.values());
}
