import type {
  Booking,
  BookingListItem,
  MeetingListItem,
  BookingViewModel,
  CalendarMeeting,
  GestionaleOp,
  MeetingNote,
  NoteViewModel,
  Room,
} from "./types";
import { isoDate, overlaps } from "./time";

/*
  ── Connettori finti del gestionale ─────────────────────────────────────
  Nella versione definitiva ogni funzione qui sotto diventa una chiamata a
  un'API reale (prenotazione postazioni, calendario, note). Per ora lo stato
  vive in memoria nel processo del server, con dati di partenza relativi a
  oggi, così le prenotazioni fatte in chat sono visibili anche dopo un
  ricaricamento della pagina (finché il server non si riavvia).
*/

export const ADMIN_NAME = "Luca Braggion";

export const ROOMS: Room[] = [
  {
    id: "sala-rossa",
    name: "Sala rossa",
    desks: [
      { id: "R1", label: "R1", x: 22, y: 30 },
      { id: "R2", label: "R2", x: 50, y: 30 },
      { id: "R3", label: "R3", x: 78, y: 30 },
      { id: "R4", label: "R4", x: 50, y: 72 },
    ],
  },
  {
    id: "stanzetta-grigia",
    name: "Stanzetta grigia",
    desks: [
      { id: "G1", label: "G1", x: 30, y: 50 },
      { id: "G2", label: "G2", x: 70, y: 50 },
    ],
  },
];

/** Persone note al gestionale, per riconoscere i nomi nelle richieste. */
export const PEOPLE = [
  "Antonio Colucci",
  "Elena Bartoloni",
  "Maria Ricci",
  "Piero Conti",
  "Elena Ferrari",
  "Studio Russo",
];

interface Store {
  bookings: Booking[];
  meetings: CalendarMeeting[];
  notes: MeetingNote[];
  seq: number;
  /** Giorno (AAAA-MM-GG) su cui sono calcolati ieri/oggi/domani dei dati di partenza. */
  seededOn: string;
}

const m = (h: number, min = 0) => h * 60 + min;

function seedStore(): Store {
  const yesterday = isoDate(-1);
  const today = isoDate(0);
  const tomorrow = isoDate(1);

  const bookings: Booking[] = [
    { id: "bk-seed-1", roomId: "sala-rossa", deskId: "R1", date: yesterday, start: m(9), end: m(12, 30), who: ADMIN_NAME, status: "confermata", source: "seed" },
    { id: "bk-seed-2", roomId: "sala-rossa", deskId: "R1", date: today, start: m(9), end: m(10, 30), who: "Elena Ferrari", status: "confermata", source: "seed" },
    { id: "bk-seed-3", roomId: "sala-rossa", deskId: "R3", date: today, start: m(10), end: m(13), who: "Piero Conti", status: "confermata", source: "seed" },
    { id: "bk-seed-4", roomId: "stanzetta-grigia", deskId: "G1", date: today, start: m(11), end: m(12, 30), who: "Maria Ricci", status: "confermata", source: "seed" },
    { id: "bk-seed-5", roomId: "sala-rossa", deskId: "R2", date: today, start: m(14), end: m(16), who: "Elena Bartoloni", status: "confermata", source: "seed" },
    { id: "bk-seed-6", roomId: "sala-rossa", deskId: "R4", date: tomorrow, start: m(9), end: m(13), who: "Antonio Colucci", status: "confermata", source: "seed" },
    { id: "bk-seed-7", roomId: "sala-rossa", deskId: "R2", date: yesterday, start: m(11), end: m(12, 30), who: ADMIN_NAME, status: "confermata", source: "seed" },
    { id: "bk-seed-8", roomId: "stanzetta-grigia", deskId: "G1", date: yesterday, start: m(9), end: m(10, 30), who: ADMIN_NAME, status: "confermata", source: "seed" },
  ];

  /* Calendario di Luca: stessi appuntamenti ogni giorno, per semplicità. */
  const meetings: CalendarMeeting[] = [];
  for (const date of [yesterday, today, tomorrow]) {
    meetings.push(
      { id: `mt-${date}-1`, date, start: m(10), end: m(11), title: "Aggiornamento con Antonio Colucci", attendees: ["Antonio Colucci"], place: "Sala rossa" },
      { id: `mt-${date}-2`, date, start: m(14, 30), end: m(15, 15), title: "Riunione operativa Genio", attendees: ["Maria Ricci", "Piero Conti"], place: "Zoom A" },
      { id: `mt-${date}-3`, date, start: m(16, 30), end: m(17, 30), title: "Revisione Monitor Braggio 2.0", attendees: ["Elena Bartoloni"], place: "Studio" },
      { id: `mt-${date}-4`, date, start: m(11, 30), end: m(12, 30), title: "Riunione con lo Studio Russo", attendees: ["Studio Russo"], place: "Sala rossa" },
    );
  }

  const notes: MeetingNote[] = [
    {
      id: "nt-seed-1",
      meetingId: `mt-${yesterday}-3`,
      text: "Chiudere la lista dei punti aperti sul monitor entro venerdì.",
      author: ADMIN_NAME,
      createdAt: new Date().toISOString(),
    },
    {
      id: "nt-seed-2",
      meetingId: `mt-${today}-2`,
      text: "Portare i numeri dell'occupazione postazioni della settimana.",
      author: ADMIN_NAME,
      createdAt: new Date().toISOString(),
    },
    {
      id: "nt-seed-3",
      meetingId: `mt-${yesterday}-4`,
      text: "Portare la fattura FT-2026-119 e il preventivo aggiornato.",
      author: ADMIN_NAME,
      createdAt: new Date().toISOString(),
    },
  ];

  return { bookings, meetings, notes, seq: 0, seededOn: today };
}

const g = globalThis as unknown as { __jarvisGestionale2?: Store };
/* I dati di partenza sono relativi a oggi: a un cambio di giorno (server
   rimasto acceso oltre mezzanotte) si rigenerano, invece di restare fermi
   al giorno di avvio. */
function store(): Store {
  if (!g.__jarvisGestionale2 || g.__jarvisGestionale2.seededOn !== isoDate(0)) g.__jarvisGestionale2 = seedStore();
  return g.__jarvisGestionale2;
}

/* La cronologia della chat resta nel browser anche dopo un riavvio del
   server: gli id includono un segno dell'avvio, così una bolla vecchia non
   può mai puntare a una prenotazione o a una nota nuova con lo stesso numero. */
const BOOT = Date.now().toString(36);
const nextId = (prefix: string) => `${prefix}-${BOOT}-${++store().seq}`;

/** Riporta il gestionale ai dati di partenza (pulsante «Ripristina dati demo»). */
export function resetStore(): void {
  g.__jarvisGestionale2 = seedStore();
}

/* ── Prenotazione postazioni ───────────────────────────────────────── */

export type BookResult =
  | { ok: true; booking: Booking; room: Room; skipped: string[] }
  | { ok: false; reason: "nessuna-postazione"; room: Room; alternatives: { room: Room; deskId: string }[] };

export function bookDesk(args: {
  roomId: string;
  date: string;
  start: number;
  end: number;
}): BookResult {
  const s = store();
  const room = ROOMS.find((r) => r.id === args.roomId)!;
  const busy = (roomId: string, deskId: string) =>
    s.bookings.some(
      (b) =>
        b.status === "confermata" &&
        b.roomId === roomId &&
        b.deskId === deskId &&
        b.date === args.date &&
        overlaps(b.start, b.end, args.start, args.end),
    );

  const skipped: string[] = [];
  for (const desk of room.desks) {
    if (busy(room.id, desk.id)) {
      skipped.push(desk.label);
      continue;
    }
    const booking: Booking = {
      id: nextId("bk"),
      roomId: room.id,
      deskId: desk.id,
      date: args.date,
      start: args.start,
      end: args.end,
      who: ADMIN_NAME,
      status: "confermata",
      source: "chat",
    };
    s.bookings.push(booking);
    return { ok: true, booking, room, skipped };
  }

  const alternatives: { room: Room; deskId: string }[] = [];
  for (const other of ROOMS) {
    if (other.id === room.id) continue;
    const free = other.desks.find((d) => !busy(other.id, d.id));
    if (free) alternatives.push({ room: other, deskId: free.id });
  }
  return { ok: false, reason: "nessuna-postazione", room, alternatives };
}

export function getBookingView(bookingId: string): BookingViewModel | null {
  const s = store();
  const booking = s.bookings.find((b) => b.id === bookingId);
  if (!booking) return null;
  const room = ROOMS.find((r) => r.id === booking.roomId)!;
  const dayBookings = s.bookings.filter(
    (b) => b.roomId === room.id && b.date === booking.date && b.status === "confermata",
  );
  return { booking, room, dayBookings };
}

/** Altre prenotazioni confermate della stessa postazione nello stesso giorno. */
export function otherBookingsOnDesk(booking: Booking): { start: number; end: number }[] {
  return store()
    .bookings.filter(
      (b) =>
        b.id !== booking.id &&
        b.status === "confermata" &&
        b.roomId === booking.roomId &&
        b.deskId === booking.deskId &&
        b.date === booking.date,
    )
    .map((b) => ({ start: b.start, end: b.end }));
}

/* ── Calendario e note ─────────────────────────────────────────────── */

export function findMeeting(args: {
  date: string;
  start?: number;
  end?: number;
  attendee?: string;
}): CalendarMeeting | null {
  const day = store().meetings.filter((mt) => mt.date === args.date);
  const withPerson = args.attendee ? day.filter((mt) => mt.attendees.includes(args.attendee!)) : day;
  if (args.start == null || args.end == null) return withPerson[0] ?? null;

  let best: CalendarMeeting | null = null;
  let bestOverlap = 0;
  for (const mt of withPerson) {
    const o = Math.min(mt.end, args.end) - Math.max(mt.start, args.start);
    if (o > bestOverlap) {
      best = mt;
      bestOverlap = o;
    }
  }
  return best;
}

export function meetingsAt(args: { date: string; start: number; end: number }): CalendarMeeting[] {
  return store().meetings.filter(
    (mt) => mt.date === args.date && overlaps(mt.start, mt.end, args.start, args.end),
  );
}

export function addNote(meetingId: string, text: string): MeetingNote | null {
  const s = store();
  if (!s.meetings.some((mt) => mt.id === meetingId)) return null;
  const note: MeetingNote = {
    id: nextId("nt"),
    meetingId,
    text,
    author: ADMIN_NAME,
    createdAt: new Date().toISOString(),
  };
  s.notes.push(note);
  return note;
}

export function getMeeting(meetingId: string): CalendarMeeting | null {
  return store().meetings.find((mt) => mt.id === meetingId) ?? null;
}

export function getNoteView(meetingId: string, highlightNoteId: string | null): NoteViewModel | null {
  const s = store();
  const meeting = s.meetings.find((mt) => mt.id === meetingId);
  if (!meeting) return null;
  return {
    meeting,
    dayMeetings: s.meetings.filter((mt) => mt.date === meeting.date).sort((a, b) => a.start - b.start),
    notes: s.notes.filter((n) => n.meetingId === meetingId),
    highlightNoteId,
  };
}

/* ── Elenchi per le schermate della mappa ──────────────────────────── */

export function listBookings(): BookingListItem[] {
  const from = isoDate(0);
  return store()
    .bookings.filter((b) => b.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
    .map((b) => {
      const room = ROOMS.find((r) => r.id === b.roomId)!;
      return { ...b, roomName: room.name, deskLabel: room.desks.find((d) => d.id === b.deskId)?.label ?? b.deskId };
    });
}

/** Riunioni di oggi in poi, più quelle passate che hanno già una nota. */
export function listMeetings(): MeetingListItem[] {
  const s = store();
  const today = isoDate(0);
  return s.meetings
    .map((mt) => ({ ...mt, noteCount: s.notes.filter((n) => n.meetingId === mt.id).length }))
    .filter((mt) => mt.date >= today || mt.noteCount > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
}

/* ── Operazioni dirette dalle viste ────────────────────────────────── */

export function applyOp(op: GestionaleOp): { ok: boolean; error?: string } {
  const s = store();
  switch (op.op) {
    case "cancel-booking": {
      const b = s.bookings.find((x) => x.id === op.bookingId);
      if (!b) return { ok: false, error: "Prenotazione non trovata." };
      b.status = "annullata";
      return { ok: true };
    }
    case "add-note": {
      const text = op.text.trim();
      if (!text) return { ok: false, error: "La nota è vuota." };
      return addNote(op.meetingId, text) ? { ok: true } : { ok: false, error: "Riunione non trovata." };
    }
    case "delete-note": {
      const i = s.notes.findIndex((n) => n.id === op.noteId);
      if (i < 0) return { ok: false, error: "Nota non trovata." };
      s.notes.splice(i, 1);
      return { ok: true };
    }
  }
}
