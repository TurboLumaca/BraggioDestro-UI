import { isoDate } from "./time";

/*
  ── Parser delle richieste in italiano (versione simulata) ──────────────
  Sostituisce il modello linguistico: riconosce due intenti (prenotare una
  postazione, aggiungere una nota a una riunione) e ne estrae i parametri.
  Nella versione definitiva questo passaggio lo fa il modello con tool use e
  questo file sparisce; i connettori sotto restano gli stessi.
*/

export interface ParsedBooking {
  roomId?: string;
  date: string;
  start?: number;
  end?: number;
  /** Fine dedotta (un'ora) perché la richiesta indicava solo l'inizio. */
  endAssumed: boolean;
}

export interface ParsedNote {
  text: string;
  person?: string;
  date: string;
  start?: number;
  end?: number;
}

export interface ParsedRequest {
  booking?: ParsedBooking;
  note?: ParsedNote;
}

const T = String.raw`(\d{1,2})(?:[:.](\d{2}))?(?:\s+e\s+(mezza|mezzo|un\s+quarto))?`;
const RANGE_RE = new RegExp(String.raw`\bdalle?(?:\s+ore)?\s+${T}\s+(?:alle?(?:\s+ore)?|fino\s+alle?|a)\s+${T}`, "i");
const SINGLE_RE = new RegExp(String.raw`\b(?:per\s+le|alle?|dalle?|delle)(?:\s+ore)?\s+${T}`, "i");

const ROOM_PATTERNS: { id: string; re: RegExp }[] = [
  { id: "sala-rossa", re: /sala\s+ross[ao]/i },
  { id: "stanzetta-grigia", re: /stanz(?:etta|a)\s+grigi[ao]/i },
];

const smallHour = (h: string) => Number(h) >= 1 && Number(h) <= 7;

function toMinutes(h: string, mm?: string, word?: string, afternoon = true): number {
  let hour = Number(h);
  /* Orari d'ufficio: «alle 3» vuol dire le 15. */
  if (afternoon && hour >= 1 && hour <= 7) hour += 12;
  let min = mm ? Number(mm) : 0;
  if (word) min = /quarto/i.test(word) ? 15 : 30;
  return hour * 60 + min;
}

function validTime(min: number): boolean {
  return min >= 0 && min <= 24 * 60;
}

function parseDate(text: string): string {
  if (/\bdopodomani\b/i.test(text)) return isoDate(2);
  if (/\bdomani\b/i.test(text)) return isoDate(1);
  if (/\bieri\b/i.test(text)) return isoDate(-1);
  return isoDate(0);
}

function parseTimes(text: string): { start?: number; end?: number; endAssumed: boolean } {
  const r = RANGE_RE.exec(text);
  if (r) {
    /* Negli intervalli il pomeriggio vale solo se entrambi gli estremi sono
       ore piccole: «dalle 3 alle 5» è 15-17, «dalle 7 alle 9» resta 7-9. */
    const afternoon = smallHour(r[1]) && smallHour(r[4]);
    const start = toMinutes(r[1], r[2], r[3], afternoon);
    let end = toMinutes(r[4], r[5], r[6], afternoon);
    if (end <= start && end + 12 * 60 <= 24 * 60) end += 12 * 60;
    if (validTime(start) && validTime(end) && end > start) return { start, end, endAssumed: false };
  }
  const s = SINGLE_RE.exec(text);
  if (s) {
    const start = toMinutes(s[1], s[2], s[3]);
    if (validTime(start) && start < 24 * 60) {
      const dur = /\bper\s+(\d{1,2})\s+or[ae]\b/i.exec(text);
      const minutes = dur ? Number(dur[1]) * 60 : 60;
      return { start, end: Math.min(start + minutes, 24 * 60), endAssumed: true };
    }
  }
  return { endAssumed: false };
}

/** Persona nota: nome completo, oppure nome di battesimo se non ambiguo. */
export function findPerson(
  text: string,
  people: string[],
): { name: string; end: number } | null {
  const lower = text.toLowerCase();
  let best: { name: string; start: number; end: number } | null = null;
  for (const name of people) {
    const i = lower.indexOf(name.toLowerCase());
    if (i >= 0 && (!best || i < best.start)) best = { name, start: i, end: i + name.length };
  }
  if (best) return { name: best.name, end: best.end };

  const firsts = people.map((p) => p.split(" ")[0].toLowerCase());
  for (const name of people) {
    const first = name.split(" ")[0].toLowerCase();
    if (firsts.filter((f) => f === first).length !== 1) continue;
    const m = new RegExp(String.raw`\b${first}\b`, "i").exec(text);
    if (m) return { name, end: m.index + m[0].length };
  }
  return null;
}

function cleanNote(raw: string): string {
  let t = raw.trim().replace(/^[\s,:;\-–]+/, "");
  t = t.replace(/^(?:che|di|ricordando(?:mi)?\s+che|scrivendo\s+che)\s+/i, "").trim();
  if (!t) return "";
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function extractNoteText(segment: string, person: { end: number } | null): string {
  if (person) return cleanNote(segment.slice(person.end));

  const colon = segment.indexOf(":");
  if (colon >= 0) return cleanNote(segment.slice(colon + 1));

  const afterTime = /(?:orario|\d{1,2}(?:[:.]\d{2})?)\s*,?\s+che\s+([\s\S]+)$/i.exec(segment);
  if (afterTime) return cleanNote(afterTime[1]);

  const afterMeeting = /\b(?:riunione|incontro|call)\s+che\s+(?!ho\b)([\s\S]+)$/i.exec(segment);
  if (afterMeeting) return cleanNote(afterMeeting[1]);

  return "";
}

export function parseRequest(text: string, people: string[]): ParsedRequest {
  const out: ParsedRequest = {};
  const date = parseDate(text);
  const times = parseTimes(text);

  const noteKw = /\b(nota|note|appunto|appunti|annota\w*)\b/i.exec(text);
  const meetingKw = /\b(riunion\w*|incontr\w*|call)\b/i.test(text);
  const wantsNote = !!noteKw && meetingKw;

  /* Una parola come «prenotare» dentro il testo della nota non è una richiesta
     di prenotazione: con una nota si guarda solo la parte prima di «nota». */
  const head = wantsNote && noteKw ? text.slice(0, noteKw.index) : text;
  const bookingKw = /\b(prenot\w*|riserv\w*|blocc\w*)\b/i.test(head);
  const deskKw = /\b(postazion\w*|scrivania|scrivanie)\b/i.test(text);
  const wantsBooking = bookingKw ? true : deskKw && !wantsNote;

  if (wantsBooking) {
    const room = ROOM_PATTERNS.find((r) => r.re.test(text));
    out.booking = {
      roomId: room?.id,
      date,
      start: times.start,
      end: times.end,
      endAssumed: times.endAssumed,
    };
  }

  if (wantsNote && noteKw) {
    const segment = text.slice(noteKw.index);
    /* La persona citata nella frase della nota ha la precedenza: il testo
       della nota comincia dopo il suo nome. */
    const personInSegment = findPerson(segment, people);
    const person = personInSegment ?? findPerson(text, people);
    out.note = {
      text: extractNoteText(segment, personInSegment),
      person: person?.name,
      date,
      start: times.start,
      end: times.end,
    };
  }

  return out;
}
