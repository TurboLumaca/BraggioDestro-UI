import type { TagId } from "@/lib/jarvis/data";
import { at, atWorkday, dayLabel } from "./scenario";

/*
  Ufficio e collaboratori · dati fittizi coerenti con data.ts
  (9 tutor attivi su 11, postazioni P1-P4 e aule A1-A3, 78% di occupazione).
  I compensi del mese scorso sono la base delle ritenute del prossimo F24
  (il 16): 15.750,00 € × 20% = 3.150,00 €, come in DL-3.
*/

/** Rientro dei tutor in pausa. */
export const PAUSE_UNTIL = at("12/01/2027");

export interface Tutor {
  id: string;
  name: string;
  subject: string;
  status: "attivo" | "pausa";
  /** Eventi del mese (lezioni e appuntamenti). */
  events: number;
  /** Compenso lordo del mese scorso, base della ritenuta (solo tutor attivi). */
  compenso: number;
  next: string;
  note?: string;
}

export const TUTORS: Tutor[] = [
  { id: "T-1", name: "Maria Ricci", subject: "Fisica applicata", status: "attivo", events: 32, compenso: 3_600, next: "Oggi 09:30, Zoom A" },
  { id: "T-2", name: "Luca Bianchi", subject: "Matematica, analisi", status: "attivo", events: 18, compenso: 2_700, next: "Oggi 16:15, Zoom B (da spostare)" },
  { id: "T-3", name: "Piero Conti", subject: "Metodo di studio", status: "attivo", events: 8, compenso: 2_250, next: "Oggi 11:00, Postazione 3" },
  { id: "T-4", name: "Giulia Marchetti", subject: "Italiano e latino", status: "attivo", events: 14, compenso: 1_950, next: `${dayLabel(atWorkday("04/12/2026"))} 15:00, Aula 2` },
  { id: "T-5", name: "Davide Colombo", subject: "Chimica", status: "attivo", events: 11, compenso: 1_500, next: `${dayLabel(atWorkday("04/12/2026"))} 17:00, Zoom A` },
  { id: "T-6", name: "Sara Fontana", subject: "Inglese", status: "attivo", events: 9, compenso: 1_350, next: `${dayLabel(atWorkday("07/12/2026"))} 10:30, Zoom B` },
  { id: "T-7", name: "Paolo Greco", subject: "Informatica", status: "attivo", events: 7, compenso: 1_050, next: `${dayLabel(atWorkday("07/12/2026"))} 16:00, Postazione 2` },
  { id: "T-8", name: "Chiara Villa", subject: "Biologia", status: "attivo", events: 5, compenso: 750, next: `${dayLabel(atWorkday("08/12/2026"))} 14:30, Aula 3` },
  { id: "T-9", name: "Anna Rinaldi", subject: "Metodo di studio, medie", status: "attivo", events: 4, compenso: 600, next: `${dayLabel(atWorkday("08/12/2026"))} 16:30, Postazione 4` },
  { id: "T-10", name: "Marco Esposito", subject: "Storia e filosofia", status: "pausa", events: 0, compenso: 0, next: `Rientra il ${PAUSE_UNTIL}`, note: "In pausa" },
  { id: "T-11", name: "Elisa Monti", subject: "Inglese, certificazioni", status: "pausa", events: 0, compenso: 0, next: `Rientra il ${PAUSE_UNTIL}`, note: "In pausa" },
];

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  note: string;
}

export const STAFF: StaffMember[] = [
  { id: "S-1", name: "Antonio Colucci", role: "Collaboratore, operativo e amministrazione", note: "Riunione con Luca domani alle 10:00" },
  { id: "S-2", name: "Elena Bartoloni", role: "Collaboratrice, segreteria e postazioni", note: "Gestisce prenotazioni e primo contatto" },
];

/* ── Occupazione ────────────────────────────────────────────────────── */

/** Occupazione per giorno, media 78%. Il valore di oggi è parziale. */
export const OCCUPANCY_WEEK = [
  { day: "Lun", pct: 72 },
  { day: "Mar", pct: 85 },
  { day: "Mer", pct: 78 },
  { day: "Gio", pct: 80 },
  { day: "Ven", pct: 75 },
];

/** Occupazione della settimana per spazio (ore prenotate ÷ ore disponibili). */
export const OCCUPANCY_BY_SPACE: Record<string, number> = {
  P1: 86,
  P2: 80,
  P3: 92,
  P4: 64,
  A1: 90,
  A2: 70,
  A3: 64,
};

/** Fasce di oggi per spazio, in minuti dalla mezzanotte. */
export interface DaySlot {
  from: number;
  to: number;
  label: string;
  state: "occupata" | "prenotata";
}

const t = (h: number, m = 0) => h * 60 + m;

export const DAY_SLOTS: Record<string, DaySlot[]> = {
  P1: [{ from: t(9), to: t(12), label: "Elena Ferrari, consultazione LBC", state: "occupata" }],
  P2: [{ from: t(9, 30), to: t(13), label: "Preparazione materiale didattico", state: "occupata" }],
  P3: [{ from: t(11), to: t(12, 30), label: "Metodo di studio, Piero Conti", state: "occupata" }],
  P4: [{ from: t(14, 30), to: t(15, 15), label: "Riunione operativa Genio", state: "prenotata" }],
  A1: [{ from: t(16, 45), to: t(18, 30), label: "Piero Conti, proiettore", state: "prenotata" }],
  A2: [],
  A3: [],
};

export const DAY_RANGE = { from: t(9), to: t(19) };

/* ── Contatti ───────────────────────────────────────────────────────── */

export interface OfficeContact {
  id: string;
  name: string;
  kind: "Cliente" | "Famiglia" | "Fornitore";
  note: string;
  last: string;
  tag: TagId;
  /** Collegamento a una fattura SDI di data.ts. */
  invoice?: string;
}

export const OFFICE_CONTACTS: OfficeContact[] = [
  { id: "K-1", name: "Elena Ferrari", kind: "Cliente", note: "Contratto LBC annuale, consultazioni a Milano", last: "4 eventi nel mese", tag: "LBC" },
  { id: "K-2", name: "Studio Russo", kind: "Cliente", note: "FT-2026-119, 860,00 €, in invio allo SDI", last: `Ultimo contatto ${at("01/12/2026")}`, tag: "GENIO", invoice: "FT-2026-119" },
  { id: "K-3", name: "Cliente Meridiana", kind: "Cliente", note: "FT-2026-118, 2.400,00 €, accettata", last: `Ultimo contatto ${at("28/11/2026")}`, tag: "GENIO", invoice: "FT-2026-118" },
  { id: "K-4", name: "Famiglia Galli", kind: "Famiglia", note: "Corso di fisica, in attesa di conferma iscrizione", last: `Richiamare entro ${dayLabel(atWorkday("05/12/2026")).toLowerCase()}`, tag: "GENIO" },
  { id: "K-5", name: "Famiglia Sartori", kind: "Famiglia", note: "Metodo di studio, ciclo base con Piero Conti", last: `Ultima lezione ${at("01/12/2026")}`, tag: "GENIO" },
];
