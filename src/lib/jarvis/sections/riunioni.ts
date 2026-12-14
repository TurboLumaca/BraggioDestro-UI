import type { TagId } from "@/lib/jarvis/data";
import { TODAY_IT, at, dayMonth, monthName } from "./scenario";

/*
  Riunioni · note e trascrizioni, coerenti con video-archive-data.ts (stessi
  video, stessi nomi, stesse date). Il calendario (oggi e prossimi giorni)
  vive nel gestionale: vedi lib/jarvis/chat/seed-world.ts. Le date seguono
  la data vera: at() le tiene alla stessa distanza da oggi.
*/

/** Arrivo della nuova tutor di matematica, deciso nello staff mensile. */
const NEW_TUTOR_FROM = at("12/01/2027");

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
    decisions: [`Nuova tutor di matematica dal ${dayMonth(NEW_TUTOR_FROM)}.`, "Il sabato mattina si usa anche la Stanzetta grigia."],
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
