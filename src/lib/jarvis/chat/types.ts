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
  status: "confermata" | "annullata";
  /** Chi l'ha creata: la chat o la vista. */
  source: "chat" | "seed";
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

export interface AssistantMessage {
  id: string;
  role: "assistant";
  text: string;
  area: Area;
  steps: ToolStep[];
  bubbles: Bubble[];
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
  | { op: "delete-note"; noteId: string };

/* ── Elenchi per le schermate della mappa ──────────────────────────── */

export type BookingListItem = Booking & { roomName: string; deskLabel: string };

export type MeetingListItem = CalendarMeeting & { noteCount: number };
