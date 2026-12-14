import type { TagId } from "@/lib/jarvis/data";

/*
  Tipi condivisi tra client (chat, bolle, viste) e server (API simulate,
  connettori finti del gestionale). Nessuna dipendenza da React o da Node.
*/

export type Area = "soldi" | "collaboratori" | "riunioni" | "progetti";

export const AREAS: { id: Area; label: string; hint: string }[] = [
  { id: "soldi", label: "Soldi", hint: "Liquidità, fisco, costi fissi, rimborsi" },
  { id: "collaboratori", label: "Collaboratori", hint: "Postazioni, contatti, agenda" },
  { id: "riunioni", label: "Riunioni", hint: "Calendario, note, archivio video" },
  { id: "progetti", label: "Progetti", hint: "Stato e attività dei progetti" },
];

export const AREA_LABEL: Record<Area, string> = Object.fromEntries(
  AREAS.map((a) => [a.id, a.label]),
) as Record<Area, string>;

/* ── Entità del gestionale ─────────────────────────────────────────── */

export interface DeskLayout {
  id: string;
  label: string;
  /** Posizione nella piantina, in percentuale della stanza. */
  x: number;
  y: number;
}

export interface Room {
  id: string;
  name: string;
  desks: DeskLayout[];
}

export interface Booking {
  id: string;
  roomId: string;
  deskId: string;
  /** Data locale AAAA-MM-GG. */
  date: string;
  /** Minuti dalla mezzanotte. */
  start: number;
  end: number;
  who: string;
  /** Per cosa serve, se non è chiaro dal nome (es. «Consultazione LBC»). */
  purpose?: string;
  status: "confermata" | "annullata";
  /** Chi l'ha creata: la chat, la mappa o i dati di partenza. */
  source: "chat" | "mappa" | "seed";
}

export interface MeetingNote {
  id: string;
  meetingId: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface CalendarMeeting {
  id: string;
  date: string;
  start: number;
  end: number;
  title: string;
  attendees: string[];
  place: string;
  /* Campi letti dalle schermate Riunioni della mappa. */
  /** Stato dell'invito; senza, la riunione è confermata. */
  state?: MeetingState;
  /** Registrata su Zoom e poi trascritta nell'archivio video. */
  record?: boolean;
  tags?: TagId[];
  agenda?: string;
  /** Collegamento a una sezione della mappa. */
  link?: { id: string; label: string };
  /** Orari liberi proposti, per le riunioni da spostare. */
  proposals?: MoveSlot[];
  /** Orario di prima, se la riunione è stata spostata. */
  movedFrom?: { date: string; start: number };
}

export type MeetingState = "confermata" | "in-attesa" | "da-spostare";

export interface MoveSlot {
  /** Data locale AAAA-MM-GG. */
  date: string;
  start: number;
  place: string;
  note: string;
}

/* ── Bolle: riferimenti + anteprima per la card nel thread ─────────── */

export interface BookingPreview {
  roomName: string;
  deskLabel: string;
  date: string;
  start: number;
  end: number;
  /** Altre prenotazioni della stessa postazione nello stesso giorno. */
  others: { start: number; end: number }[];
  /** Impostato dal client quando la prenotazione viene annullata dalla vista. */
  cancelled?: boolean;
}

export interface NotePreview {
  meetingTitle: string;
  date: string;
  start: number;
  end: number;
  attendees: string[];
  noteText: string;
  /** Impostato dal client quando la nota viene eliminata dalla vista. */
  removed?: boolean;
}

export type Bubble =
  | {
      id: string;
      kind: "booking";
      area: "collaboratori";
      bookingId: string;
      preview: BookingPreview;
    }
  | {
      id: string;
      kind: "meeting-note";
      area: "riunioni";
      meetingId: string;
      noteId: string;
      preview: NotePreview;
    };

export type BubbleKind = Bubble["kind"];

/* ── Messaggi ──────────────────────────────────────────────────────── */

export interface AttachmentMeta {
  name: string;
  size: number;
  type: string;
}

export interface ToolStep {
  tool: string;
  label: string;
  status: "ok" | "avviso" | "errore";
  detail: string;
}

/** Allegato lato client: l'anteprima (URL locale) non viene salvata né inviata. */
export type LocalAttachment = AttachmentMeta & { previewUrl?: string };

export interface UserMessage {
  id: string;
  role: "user";
  text: string;
  area: Area;
  attachments: LocalAttachment[];
  /** ISO. */
  at: string;
}

export interface VideoSourceLink {
  videoId: string;
  title: string;
  timecode: string;
  startSec: number;
}

export interface AssistantMessage {
  id: string;
  role: "assistant";
  text: string;
  area: Area;
  steps: ToolStep[];
  bubbles: Bubble[];
  videoLinks?: VideoSourceLink[];
  activityLog?: boolean;
  at: string;
}

export type ChatMessage = UserMessage | AssistantMessage;

/* ── Contratto delle API ───────────────────────────────────────────── */

export interface ChatRequest {
  text: string;
  area: Area;
  attachments: AttachmentMeta[];
}

export interface ChatResponse {
  reply: string;
  steps: ToolStep[];
  bubbles: Bubble[];
  videoLinks?: VideoSourceLink[];
  activityLog?: boolean;
}

/** Modelli completi delle viste, letti da GET /api/gestionale. */
export interface BookingViewModel {
  booking: Booking;
  room: Room;
  /** Prenotazioni di tutte le postazioni della stanza nel giorno. */
  dayBookings: Booking[];
}

export interface NoteViewModel {
  meeting: CalendarMeeting;
  dayMeetings: CalendarMeeting[];
  notes: MeetingNote[];
  highlightNoteId: string | null;
}

export type GestionaleOp =
  | { op: "cancel-booking"; bookingId: string }
  | { op: "add-note"; meetingId: string; text: string }
  | { op: "delete-note"; noteId: string }
  | { op: "book-desk"; roomId: string; deskId: string; date: string; start: number; end: number }
  | { op: "move-meeting"; meetingId: string; date: string; start: number; place?: string };

/* ── Elenchi per le schermate della mappa ──────────────────────────── */

export type BookingListItem = Booking & { roomName: string; deskLabel: string };

export type MeetingListItem = CalendarMeeting & { noteCount: number };

/** Giornata dell'ufficio per la mappa: stanze, prenotazioni di oggi, riunioni da oggi in poi. */
export interface Agenda {
  /** Oggi, AAAA-MM-GG, secondo il gestionale. */
  today: string;
  rooms: Room[];
  bookings: BookingListItem[];
  meetings: MeetingListItem[];
}
