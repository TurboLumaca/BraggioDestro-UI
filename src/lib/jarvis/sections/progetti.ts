import type { TagId } from "@/lib/jarvis/data";
import { at, atWorkday, fromToday, monthly, shortDay } from "./scenario";

/*
  Progetti · dati fittizi. Il progetto con la scheda dedicata è Monitor
  Braggio 2.0 (kickoff dodici giorni prima dello scenario, vedi le note
  dell'archivio video). Le date seguono la data vera (scenario.ts).
*/

export type Health = "nei-tempi" | "da-seguire" | "fermo";

export interface Project {
  id: string;
  name: string;
  summary: string;
  owner: string;
  tags: TagId[];
  progress: number;
  health: Health;
  nextMilestone: { label: string; date: string };
  /** Se esiste una finestra dedicata nella mappa. */
  section?: string;
}

export const PROJECTS: Project[] = [
  {
    id: "PR-1",
    name: "Monitor Braggio 2.0",
    summary: "Nuova pagina di stato per l'Owner: servizi, NAS, backup, coda video, UPS.",
    owner: "Antonio Colucci",
    tags: ["GENIO", "LBC"],
    progress: 42,
    health: "nei-tempi",
    nextMilestone: { label: "Design della dashboard", date: at("12/12/2026") },
    section: "monitor-braggio",
  },
  {
    id: "PR-2",
    name: "Catalogazione archivio video",
    summary: "Trascrizione locale e catalogazione AI delle registrazioni Zoom sul NAS.",
    owner: "Luca Braggion",
    tags: ["GENIO", "LBC"],
    progress: 85,
    health: "da-seguire",
    nextMilestone: { label: "Coda sotto i 5 video", date: at("19/12/2026") },
  },
  {
    id: "PR-3",
    name: "Calendario corsi, gennaio-giugno 2027",
    summary: "Fasce orarie, aule e tutor per il secondo semestre, con la nuova tutor di matematica.",
    owner: "Elena Bartoloni",
    tags: ["GENIO"],
    progress: 30,
    health: "nei-tempi",
    nextMilestone: { label: "Bozza condivisa con i tutor", date: at("15/12/2026") },
  },
  {
    id: "PR-4",
    name: "Chiusura contabile 2026",
    summary: "Riconciliazione dei saldi, F24 di fine anno, compenso amministratore e dividendi LBC.",
    owner: "Luca Braggion",
    tags: ["GENIO", "LBC", "PIVA"],
    progress: 55,
    health: "nei-tempi",
    nextMilestone: { label: `F24 del ${shortDay(monthly(16))} pagati`, date: monthly(16) },
  },
];

/* ── Monitor Braggio 2.0 ────────────────────────────────────────────── */

export interface Milestone {
  id: string;
  label: string;
  date: string;
  state: "fatto" | "in-corso" | "pianificato";
  detail: string;
}

/** Revisione del design della dashboard. */
export const MONITOR_REVIEW = atWorkday("09/12/2026");

export const MONITOR_MILESTONES: Milestone[] = [
  { id: "MS-1", label: "Kickoff", date: at("21/11/2026"), state: "fatto", detail: "Obiettivi e perimetro approvati dall'Owner." },
  { id: "MS-2", label: "API di monitoraggio", date: at("28/11/2026"), state: "fatto", detail: "Servizi, NAS, backup, coda video e UPS esposti in sola lettura." },
  { id: "MS-3", label: "Design della dashboard", date: at("12/12/2026"), state: "in-corso", detail: `Bozza della pagina di stato, revisione il ${shortDay(MONITOR_REVIEW)} alle 11:00.` },
  { id: "MS-4", label: "Interfaccia per l'Owner", date: at("19/12/2026"), state: "pianificato", detail: "Pagina di stato dentro Braggio Destro, riservata all'Owner." },
  { id: "MS-5", label: "Avvisi Telegram", date: at("09/01/2027"), state: "pianificato", detail: "Servizio fermo o spazio libero sotto il 10%." },
  { id: "MS-6", label: "Collaudo", date: at("23/01/2027"), state: "pianificato", detail: "Prova con interruzione simulata di un servizio." },
];

export interface ServiceStatus {
  id: string;
  label: string;
  value: string;
  ok: boolean;
  detail: string;
}

/** Stato di sistema come lo leggono le API già pronte (RNF-O1). */
export const MONITOR_SERVICES: ServiceStatus[] = [
  { id: "sv-1", label: "Server 24/7", value: "online", ok: true, detail: "Attivo da 41 giorni" },
  { id: "sv-2", label: "NAS", value: "3,84 / 8 TB", ok: true, detail: "52% libero, soglia di avviso al 10%" },
  { id: "sv-3", label: "Backup", value: "completato 03:00", ok: true, detail: "Durata 24 minuti, nessun errore" },
  { id: "sv-4", label: "Fatture SDI", value: "sinc. 08:41", ok: true, detail: "FT-2026-119 in invio" },
  { id: "sv-5", label: "Zoom", value: "connesso", ok: true, detail: "Ultima registrazione ricevuta alle 08:10" },
  { id: "sv-6", label: "Trascrizioni in locale", value: "GPU libera 62%", ok: true, detail: "3 video in elaborazione" },
  { id: "sv-7", label: "UPS", value: "online, batteria 100%", ok: true, detail: "Autonomia stimata 38 minuti" },
];

/** Spazio usato sul NAS negli ultimi 30 giorni, TB (arriva a 3,84). */
export const NAS_TREND = [
  3.31, 3.32, 3.34, 3.34, 3.36, 3.39, 3.4, 3.4, 3.43, 3.45, 3.45, 3.47, 3.5, 3.5, 3.52, 3.55, 3.55, 3.58, 3.6, 3.6, 3.63,
  3.66, 3.68, 3.7, 3.72, 3.75, 3.78, 3.8, 3.82, 3.84,
];

/** Video elaborati al giorno negli ultimi sette giorni, oggi compreso. */
const JOBS_PER_DAY = [4, 5, 1, 3, 7, 5, 6];
export const JOBS_WEEK = JOBS_PER_DAY.map((n, i) => ({ date: fromToday(i - 6), day: fromToday(i - 6).slice(0, 2), n }));
