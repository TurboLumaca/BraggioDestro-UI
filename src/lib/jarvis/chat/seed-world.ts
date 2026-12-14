import { isoDate } from "./time";
import type { Booking, CalendarMeeting, MeetingNote } from "./types";

/*
  ── Dati di partenza del gestionale: l'unico mondo demo ─────────────────
  Stanze, prenotazioni, calendario e note che vedono sia la chat sia la
  mappa (Ufficio, Riunioni). Le date sono relative al giorno in cui il
  gestionale si avvia, così restano credibili ogni giorno; le riunioni non
  cadono mai di sabato o domenica.

  Gli id «bk-seed-*», «nt-seed-*» e «mt-<data>-1..4» sono citati dalla
  cronologia di partenza della chat (seed-history.ts): non cambiarli.
*/

export const ADMIN_NAME = "Luca Braggion";

const m = (h: number, min = 0) => h * 60 + min;

function dateFrom(iso: string): Date {
  const [y, mo, d] = iso.split("-").map(Number);
  return new Date(y, mo - 1, d);
}

const isoOf = (d: Date) => isoDate(0, d);

/** Oggi più n giorni; con workday, sabato e domenica passano al lunedì. */
function day(n: number, workday = false): string {
  const d = dateFrom(isoDate(n));
  if (workday) {
    const wd = d.getDay();
    if (wd === 6) d.setDate(d.getDate() + 2);
    if (wd === 0) d.setDate(d.getDate() + 1);
  }
  return isoOf(d);
}

/** Prossimo 16 del mese a partire da una data (scadenza F24). */
function nextF24(fromIso: string): string {
  const d = dateFrom(fromIso);
  const due = new Date(d.getFullYear(), d.getMonth() + (d.getDate() > 16 ? 1 : 0), 16);
  return isoOf(due);
}

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const monthOf = (iso: string, k = 0) => MESI[(((dateFrom(iso).getMonth() + k) % 12) + 12) % 12];
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export interface SeedWorld {
  bookings: Booking[];
  meetings: CalendarMeeting[];
  notes: MeetingNote[];
}

export function seedWorld(): SeedWorld {
  const yesterday = day(-1);
  const today = day(0);
  const tomorrow = day(1);

  const seed = (b: Omit<Booking, "status" | "source" | "who"> & { who?: string }): Booking => ({
    who: ADMIN_NAME,
    status: "confermata",
    source: "seed",
    ...b,
  });

  const bookings: Booking[] = [
    seed({ id: "bk-seed-1", roomId: "sala-rossa", deskId: "R1", date: yesterday, start: m(9), end: m(12, 30) }),
    seed({ id: "bk-seed-7", roomId: "sala-rossa", deskId: "R2", date: yesterday, start: m(11), end: m(12, 30) }),
    seed({ id: "bk-seed-8", roomId: "stanzetta-grigia", deskId: "G1", date: yesterday, start: m(9), end: m(10, 30) }),
    seed({ id: "bk-seed-2", roomId: "sala-rossa", deskId: "R1", date: today, start: m(9), end: m(12), who: "Elena Ferrari", purpose: "Consultazione LBC" }),
    seed({ id: "bk-seed-9", roomId: "sala-rossa", deskId: "R2", date: today, start: m(9, 30), end: m(13), who: "Giulia Marchetti", purpose: "Preparazione materiale didattico" }),
    seed({ id: "bk-seed-5", roomId: "sala-rossa", deskId: "R2", date: today, start: m(14), end: m(16), who: "Elena Bartoloni" }),
    seed({ id: "bk-seed-3", roomId: "sala-rossa", deskId: "R3", date: today, start: m(11), end: m(12, 30), who: "Piero Conti", purpose: "Metodo di studio, ciclo base" }),
    seed({ id: "bk-seed-10", roomId: "sala-rossa", deskId: "R4", date: today, start: m(14, 30), end: m(15, 15), who: "Team Genio", purpose: "Riunione operativa Genio" }),
    seed({ id: "bk-seed-4", roomId: "stanzetta-grigia", deskId: "G1", date: today, start: m(11), end: m(12, 30), who: "Maria Ricci" }),
    seed({ id: "bk-seed-11", roomId: "stanzetta-grigia", deskId: "G2", date: today, start: m(16, 45), end: m(18, 30), who: "Piero Conti", purpose: "Lezione con il proiettore" }),
    seed({ id: "bk-seed-6", roomId: "sala-rossa", deskId: "R4", date: tomorrow, start: m(9), end: m(13), who: "Antonio Colucci" }),
  ];

  /* Riunioni future, con gli scarti in giorni da oggi con cui sono state scritte. */
  const f1 = day(1, true);
  const f4 = day(7, true);
  const future: CalendarMeeting[] = [
    {
      id: "mt-f1", date: f1, start: m(10), end: m(10, 45), title: "Punto operativo con Antonio Colucci",
      attendees: ["Antonio Colucci"], place: "Zoom A", state: "confermata", record: true, tags: ["GENIO", "LBC"],
      agenda: `Calendario consultazioni LBC di ${monthOf(f1)}, passaggio delle note dalla riunione di oggi.`,
    },
    {
      id: "mt-f2", date: day(2, true), start: m(9, 30), end: m(10, 30), title: "Colloquio con la famiglia Galli",
      attendees: ["Famiglia Galli"], place: "Stanzetta grigia", state: "in-attesa", record: false, tags: ["GENIO"],
      agenda: "Conferma iscrizione al corso di fisica, scelta della fascia oraria.",
    },
    {
      id: "mt-f3", date: day(6, true), start: m(11), end: m(12), title: "Revisione design Monitor Braggio 2.0",
      attendees: ["Antonio Colucci", "Piero Conti"], place: "Zoom A", state: "confermata", record: true, tags: ["GENIO", "LBC"],
      agenda: "Bozza della pagina di stato, scelta dei dati da mostrare all'Owner.",
      link: { id: "monitor-braggio", label: "Apri Monitor Braggio 2.0" },
    },
    {
      id: "mt-f4", date: f4, start: m(15), end: m(15, 45), title: `Preparazione F24 del ${ddmm(nextF24(f4))}`,
      attendees: ["Consulente fiscale"], place: "Zoom B", state: "confermata", record: false, tags: ["GENIO", "PIVA"],
      agenda: "Quadro dei versamenti: IVA e contributi, ritenute, INPS, attività individuale.",
      link: { id: "fisco", label: "Apri Fisco" },
    },
    {
      id: "mt-f5", date: day(8, true), start: m(14), end: m(15, 30), title: `Staff mensile di ${monthOf(day(8, true))}`,
      attendees: ["Team Genio"], place: "Zoom A", state: "confermata", record: true, tags: ["GENIO"],
      agenda: `Chiusura del mese, orari di ${monthOf(day(8, true), 1)}, arrivo della nuova tutor di matematica.`,
    },
    {
      id: "mt-f6", date: day(12, true), start: m(11), end: m(12), title: "Inserimento della nuova tutor di matematica",
      attendees: ["Luca Bianchi"], place: "Sala rossa, R3", state: "da-spostare", record: false, tags: ["GENIO"],
      agenda: "Passaggio di consegne sui gruppi di analisi. Luca Bianchi non è libero alle 11:00.",
      proposals: [
        { date: day(13, true), start: m(11), place: "Sala rossa, R3", note: "Libera, Luca Bianchi disponibile" },
        { date: day(14, true), start: m(15), place: "Stanzetta grigia", note: "Libera, nessuna sovrapposizione" },
      ],
    },
    {
      id: "mt-f7", date: day(15, true), start: m(16), end: m(17), title: "Punto di fine mese con Elena Ferrari",
      attendees: ["Elena Ferrari"], place: "Zoom B", state: "in-attesa", record: true, tags: ["LBC"],
      agenda: `Verifica del contratto LBC e programma delle consultazioni di ${monthOf(day(15, true), 1)}.`,
    },
  ];

  /* Calendario di Luca: gli stessi appuntamenti ieri, oggi e domani. */
  const meetings: CalendarMeeting[] = [];
  const recurring = (date: string): CalendarMeeting[] => [
    { id: `mt-${date}-1`, date, start: m(10), end: m(11), title: "Aggiornamento con Antonio Colucci", attendees: ["Antonio Colucci"], place: "Sala rossa", tags: ["GENIO", "LBC"] },
    { id: `mt-${date}-2`, date, start: m(14, 30), end: m(15, 15), title: "Riunione operativa Genio", attendees: ["Maria Ricci", "Piero Conti"], place: "Sala rossa, R4", tags: ["GENIO", "PIVA"] },
    { id: `mt-${date}-3`, date, start: m(16, 30), end: m(17, 30), title: "Revisione Monitor Braggio 2.0", attendees: ["Elena Bartoloni"], place: "Studio", tags: ["GENIO", "LBC"] },
    { id: `mt-${date}-4`, date, start: m(11, 30), end: m(12, 30), title: "Riunione con lo Studio Russo", attendees: ["Studio Russo"], place: "Sala rossa", tags: ["GENIO"] },
  ];
  meetings.push(...recurring(yesterday), ...recurring(today));
  /* Domani il punto con Antonio è già tra le riunioni future: niente doppione. */
  meetings.push(...recurring(tomorrow).filter((mt) => !(f1 === tomorrow && mt.id.endsWith("-1"))));

  /* Lezioni di oggi seguite dall'Owner. */
  meetings.push(
    { id: `mt-${today}-l1`, date: today, start: m(9, 30), end: m(10, 30), title: "Fisica applicata, ripetizione", attendees: ["Maria Ricci"], place: "Zoom A", tags: ["GENIO"], record: true },
    { id: `mt-${today}-l2`, date: today, start: m(11), end: m(12, 30), title: "Metodo di studio, ciclo base", attendees: ["Piero Conti"], place: "Sala rossa, R3", tags: ["GENIO"] },
    {
      id: `mt-${today}-l3`, date: today, start: m(16, 15), end: m(17, 15), title: "Matematica, analisi 4ª", attendees: ["Luca Bianchi"], place: "Zoom B",
      tags: ["GENIO"], state: "da-spostare", record: true,
      proposals: [
        { date: today, start: m(17, 30), place: "Zoom B", note: "Libero per Luca Bianchi e per lo studente" },
        { date: day(1, true), start: m(9, 30), place: "Zoom B", note: "Libero, nessuna sovrapposizione" },
      ],
    },
    ...future,
  );

  const createdAt = new Date().toISOString();
  const notes: MeetingNote[] = [
    { id: "nt-seed-1", meetingId: `mt-${yesterday}-3`, text: "Chiudere la lista dei punti aperti sul monitor entro venerdì.", author: ADMIN_NAME, createdAt },
    { id: "nt-seed-2", meetingId: `mt-${today}-2`, text: "Portare i numeri dell'occupazione postazioni della settimana.", author: ADMIN_NAME, createdAt },
    { id: "nt-seed-3", meetingId: `mt-${yesterday}-4`, text: "Portare la fattura FT-2026-119 e il preventivo aggiornato.", author: ADMIN_NAME, createdAt },
  ];

  return { bookings, meetings, notes };
}

