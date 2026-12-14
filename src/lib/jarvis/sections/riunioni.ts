import type { TagId } from "@/lib/jarvis/data";
import { TODAY_IT, at, atWorkday, dayMonth, monthName, monthly, shortDay } from "./scenario";

/*
  Riunioni · dati fittizi coerenti con data.ts (MEETINGS_TODAY) e con
  video-archive-data.ts (stessi video, stessi nomi, stesse date). Le date
  seguono la data vera: at() le tiene alla stessa distanza da oggi.
*/

/** Arrivo della nuova tutor di matematica, deciso nello staff mensile. */
const NEW_TUTOR_FROM = at("12/01/2027");
const F24_PREP = atWorkday("10/12/2026");

export type FutureState = "confermata" | "in-attesa" | "da-spostare";

export interface FutureMeeting {
  id: string;
  date: string;
  time: string;
  durationMin: number;
  title: string;
  with: string;
  place: string;
  state: FutureState;
  record: boolean;
  tags: TagId[];
  agenda: string;
  /** Collegamento a un'altra sezione della mappa. */
  link?: { id: string; label: string };
  /** Orari alternativi, per le riunioni da spostare. */
  proposals?: MoveProposal[];
}

export interface MoveProposal {
  id: string;
  label: string;
  note: string;
}

export const FUTURE_MEETINGS: FutureMeeting[] = [
  {
    id: "F-1",
    date: atWorkday("04/12/2026"),
    time: "10:00",
    durationMin: 45,
    title: "Punto operativo con Antonio Colucci",
    with: "Antonio Colucci",
    place: "Zoom A",
    state: "confermata",
    record: true,
    tags: ["GENIO", "LBC"],
    agenda: `Calendario consultazioni LBC di ${monthName(atWorkday("04/12/2026"))}, passaggio delle note dalla riunione di oggi.`,
  },
  {
    id: "F-2",
    date: atWorkday("05/12/2026"),
    time: "09:30",
    durationMin: 60,
    title: "Colloquio con la famiglia Galli",
    with: "Famiglia Galli",
    place: "Studio, Aula 2",
    state: "in-attesa",
    record: false,
    tags: ["GENIO"],
    agenda: "Conferma iscrizione al corso di fisica, scelta della fascia oraria.",
  },
  {
    id: "F-3",
    date: atWorkday("09/12/2026"),
    time: "11:00",
    durationMin: 60,
    title: "Revisione design Monitor Braggio 2.0",
    with: "Antonio Colucci, Piero Conti",
    place: "Zoom A",
    state: "confermata",
    record: true,
    tags: ["GENIO", "LBC"],
    agenda: "Bozza della pagina di stato, scelta dei dati da mostrare all'Owner.",
    link: { id: "monitor-braggio", label: "Apri Monitor Braggio 2.0" },
  },
  {
    id: "F-4",
    date: F24_PREP,
    time: "15:00",
    durationMin: 45,
    title: `Preparazione F24 del ${shortDay(monthly(16, 0, F24_PREP))}`,
    with: "Consulente fiscale",
    place: "Zoom B",
    state: "confermata",
    record: false,
    tags: ["GENIO", "PIVA"],
    agenda: "Quadro dei versamenti: IVA e contributi, ritenute, INPS, attività individuale.",
    link: { id: "fisco", label: "Apri Fisco" },
  },
  {
    id: "F-5",
    date: atWorkday("11/12/2026"),
    time: "14:00",
    durationMin: 90,
    title: `Staff mensile di ${monthName(atWorkday("11/12/2026"))}`,
    with: "Team Genio",
    place: "Zoom A",
    state: "confermata",
    record: true,
    tags: ["GENIO"],
    agenda: `Chiusura del mese, orari di ${monthName(atWorkday("11/12/2026"), 1)}, arrivo della nuova tutor di matematica.`,
  },
  {
    id: "F-6",
    date: atWorkday("15/12/2026"),
    time: "11:00",
    durationMin: 60,
    title: "Inserimento della nuova tutor di matematica",
    with: "Luca Bianchi",
    place: "Studio, Postazione 3",
    state: "da-spostare",
    record: false,
    tags: ["GENIO"],
    agenda: "Passaggio di consegne sui gruppi di analisi. Luca Bianchi non è libero alle 11:00.",
    proposals: [
      { id: "p1", label: `${shortDay(atWorkday("16/12/2026"))} alle 11:00, Postazione 3`, note: "Libera, Luca Bianchi disponibile" },
      { id: "p2", label: `${shortDay(atWorkday("17/12/2026"))} alle 15:00, Aula 2`, note: "Libera, nessuna sovrapposizione" },
    ],
  },
  {
    id: "F-7",
    date: atWorkday("18/12/2026"),
    time: "16:00",
    durationMin: 60,
    title: "Punto di fine mese con Elena Ferrari",
    with: "Elena Ferrari",
    place: "Zoom B",
    state: "in-attesa",
    record: true,
    tags: ["LBC"],
    agenda: `Verifica del contratto LBC e programma delle consultazioni di ${monthName(atWorkday("18/12/2026"), 1)}.`,
  },
];

/** Orari alternativi proposti per la riunione di oggi da spostare (M-4). */
export const MOVE_PROPOSALS: MoveProposal[] = [
  { id: "p1", label: "Oggi 17:30, Zoom B", note: "Libero per Luca Bianchi e per lo studente" },
  { id: "p2", label: "Domani 09:30, Zoom B", note: "Libero, nessuna sovrapposizione" },
];

/* ── Note e trascrizioni (RF-2.3.3: punti chiave, decisioni, azioni, feedback) ── */

export interface NoteAction {
  id: string;
  text: string;
  owner: string;
  due: string;
  done: boolean;
}

export interface MeetingNote {
  id: string;
  title: string;
  date: string;
  duration: string;
  people: string;
  tags: TagId[];
  /** Stato della pipeline: se non è "pronta" le note non esistono ancora. */
  status: "pronta" | "catalogazione" | "trascrizione" | "coda";
  progress?: number;
  summary?: string[];
  decisions?: string[];
  actions?: NoteAction[];
  feedback?: string;
}

export const MEETING_NOTES: MeetingNote[] = [
  {
    id: "N-1",
    title: "Staff mensile",
    date: at("28/11/2026"),
    duration: "38 min",
    people: "Luca Braggion, Antonio Colucci, Maria Ricci",
    tags: ["GENIO"],
    status: "pronta",
    summary: [
      `Il carico di ${monthName(at("28/11/2026"), 1)} regge con 9 tutor attivi, ma le aule del sabato sono sature.`,
      `Dal ${dayMonth(NEW_TUTOR_FROM)} entra una nuova tutor di matematica, Luca Bianchi passa ai gruppi di analisi.`,
      "Le registrazioni Zoom arrivano sul NAS entro la sera stessa.",
    ],
    decisions: [`Nuova tutor di matematica dal ${dayMonth(NEW_TUTOR_FROM)}.`, "Il sabato mattina si usa anche Aula 3."],
    actions: [
      { id: "NA-1", text: "Aggiornare il pannello Genio con le aule del sabato", owner: "Elena Bartoloni", due: at("09/12/2026"), done: false },
      { id: "NA-2", text: "Preparare il contratto della nuova tutor", owner: "Luca Braggion", due: at("15/12/2026"), done: false },
      { id: "NA-3", text: "Avvisare le famiglie del cambio di orario del sabato", owner: "Antonio Colucci", due: at("05/12/2026"), done: true },
    ],
    feedback: "Maria Ricci: chiara e puntuale sui programmi di fisica, chiede più tempo per il materiale.",
  },
  {
    id: "N-2",
    title: "Kickoff Monitor Braggio 2.0",
    date: at("21/11/2026"),
    duration: "52 min",
    people: "Luca Braggion, Antonio Colucci, Piero Conti",
    tags: ["GENIO", "LBC"],
    status: "pronta",
    summary: [
      "La dashboard di monitoraggio attuale mostra troppi dati e nessuna priorità.",
      "Le API per servizi, NAS, backup, coda video e UPS sono già pronte.",
      "L'interfaccia nuova parte dopo l'approvazione del design.",
    ],
    decisions: ["Ridisegno della dashboard di monitoraggio.", "Pagina di stato riservata all'Owner, con avvisi Telegram."],
    actions: [
      { id: "NA-4", text: "Consegnare la bozza del design della pagina di stato", owner: "Antonio Colucci", due: at("09/12/2026"), done: false },
      { id: "NA-5", text: "Esporre le API di monitoraggio", owner: "Antonio Colucci", due: at("28/11/2026"), done: true },
      { id: "NA-6", text: "Definire le soglie degli avvisi (spazio sotto il 10%)", owner: "Luca Braggion", due: at("12/12/2026"), done: false },
    ],
  },
  {
    id: "N-3",
    title: "Fisica applicata, ripetizione",
    date: at("27/11/2026"),
    duration: "58 min",
    people: "Maria Ricci",
    tags: ["GENIO"],
    status: "pronta",
    summary: [
      "Ripasso sul moto ondulatorio: lunghezza d'onda, frequenza e velocità del suono.",
      "Due esercizi sulla riflessione hanno richiesto una seconda spiegazione.",
    ],
    decisions: ["Aggiungere un esercizio sul suono nelle dispense del corso."],
    actions: [
      { id: "NA-7", text: "Inserire l'esercizio sull'eco nelle dispense", owner: "Maria Ricci", due: at("10/12/2026"), done: false },
    ],
    feedback: "Spiegazione ordinata, buon uso degli esempi. Da migliorare i tempi sugli esercizi finali.",
  },
  {
    id: "N-6",
    title: "Corso fisica, onda e suono",
    date: at("30/11/2026"),
    duration: "38 min",
    people: "Maria Ricci",
    tags: ["GENIO"],
    status: "catalogazione",
    progress: 41,
  },
  {
    id: "N-4",
    title: "Metodo di studio, scuola media",
    date: at("01/12/2026"),
    duration: "52 min",
    people: "Piero Conti, Maria Ricci",
    tags: ["GENIO"],
    status: "trascrizione",
    progress: 68,
  },
  {
    id: "N-5",
    title: `QBR LBC, ${monthName(TODAY_IT, -1)}`,
    date: at("03/12/2026"),
    duration: "61 min",
    people: "Luca Braggion, Antonio Colucci",
    tags: ["LBC"],
    status: "coda",
    progress: 0,
  },
];
