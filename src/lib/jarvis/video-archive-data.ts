import type { TagId } from "@/lib/jarvis/data";
import { at } from "@/lib/jarvis/sections/scenario";

/*
  Archivio video · dati fittizi del mockup (ALPHA).
  Le registrazioni sono simulate: il lettore avanza un orologio interno e
  mostra la trascrizione sincronizzata. Quando i file reali del NAS saranno
  collegati basterà dare a ogni video un `src` e pilotare un <video> con lo
  stesso `currentTime`: trascrizione, capitoli e commenti non cambiano.
*/

/* ── Persone taggabili nei commenti ─────────────────────────────────── */

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  color: string;
}

export const TEAM: TeamMember[] = [
  { id: "luca", name: "Luca Braggion", role: "Amministratore", color: "#0B3B8C" },
  { id: "antonio", name: "Antonio Colucci", role: "Collaboratore", color: "#1D5CD6" },
  { id: "elena", name: "Elena Bartoloni", role: "Collaboratrice", color: "#0F766E" },
  { id: "maria", name: "Maria Ricci", role: "Tutor, Fisica applicata", color: "#B45309" },
  { id: "piero", name: "Piero Conti", role: "Tutor, Metodo di studio", color: "#475569" },
];

/* Vista OWNER: chi usa Braggio Destro in questo scenario. */
export const CURRENT_USER_ID = "luca";

export const memberById = (id: string): TeamMember => TEAM.find((m) => m.id === id) ?? TEAM[0];

/* ── Video ──────────────────────────────────────────────────────────── */

export interface TranscriptSegment {
  t: number; // secondi dall'inizio
  speaker: string; // TeamMember.id
  text: string;
}

export interface Chapter {
  t: number;
  title: string;
}

export interface ArchiveComment {
  id: string;
  authorId: string;
  text: string; // le menzioni sono scritte come "@Nome Cognome"
  at: number | null; // minuto del video a cui il commento è agganciato
  when: string;
  replies: ArchiveComment[];
}

export interface ArchiveVideo {
  id: string;
  title: string;
  date: string; // GG/MM/AAAA
  duration: number; // secondi
  source: string;
  tags: TagId[];
  /* Stato della pipeline sul NAS: decide cosa è già disponibile. */
  stage: "pronto" | "trascrizione" | "catalogazione" | "coda";
  progress: number; // 0-100, avanzamento dello stadio in corso
  speakers: string[];
  /* File reale (in /public): se c'è, il lettore usa un vero <video>.
     Senza, la registrazione è simulata. */
  src?: string;
  poster?: string;
  chapters: Chapter[];
  transcript: TranscriptSegment[];
  comments: ArchiveComment[];
  /* Solo per i video social: dove vanno e a che punto sono. */
  social?: SocialInfo;
}

export interface SocialInfo {
  platform: "Instagram" | "TikTok" | "YouTube" | "LinkedIn";
  status: "pubblicato" | "in-revisione" | "bozza";
  /* Visualizzazioni (solo pubblicati) o data prevista di uscita. */
  views?: number;
  planned?: string;
}

export const SOCIAL_STATUS_LABEL: Record<SocialInfo["status"], string> = {
  pubblicato: "Pubblicato",
  "in-revisione": "In revisione",
  bozza: "Bozza",
};

export const ARCHIVE_VIDEOS: ArchiveVideo[] = [
  {
    /* Clip vera, per provare lettore, avanti/indietro, schermo intero e commenti.
       Il testo di trascrizione e i capitoli sono SEGNAPOSTO: l'audio non è stato
       trascritto. Con la pipeline Faster-Whisper arriveranno quelli veri. */
    id: "VID-PROVA",
    title: "Prova lettore · registrazione schermo",
    date: at("01/03/2026"),
    duration: 9,
    source: "File di prova",
    tags: ["GENIO"],
    stage: "pronto",
    progress: 100,
    speakers: ["luca"],
    src: "/videos/prova-lettore.mp4",
    poster: "/videos/prova-lettore.jpg",
    chapters: [
      { t: 0, title: "Inizio (capitolo di prova)" },
      { t: 4, title: "Seconda parte (capitolo di prova)" },
    ],
    transcript: [
      { t: 0, speaker: "luca", text: "Segmento di prova 1: qui comparirà il testo vero della trascrizione." },
      { t: 3, speaker: "luca", text: "Segmento di prova 2: un clic sul minuto porta il video a questo punto." },
      { t: 6, speaker: "luca", text: "Segmento di prova 3: con l'icona del fumetto si commenta proprio questo passaggio." },
    ],
    comments: [
      {
        id: "c-prova-1",
        authorId: "luca",
        text: "@Antonio Colucci questa è la sezione di cui parlavo: guarda da qui in poi.",
        at: 4,
        when: "10 minuti fa",
        replies: [],
      },
    ],
  },
  {
    id: "VID-STAFF",
    title: "Staff mensile",
    date: at("28/11/2026"),
    duration: 2300,
    source: "Zoom A",
    tags: ["GENIO"],
    stage: "pronto",
    progress: 100,
    speakers: ["luca", "antonio", "maria"],
    chapters: [
      { t: 0, title: "Apertura e ordine del giorno" },
      { t: 300, title: "Nuova tutor di matematica" },
      { t: 780, title: "Aule del sabato" },
      { t: 1380, title: "Pannello Genio" },
      { t: 1980, title: "Riepilogo delle azioni" },
    ],
    transcript: [
      { t: 0, speaker: "luca", text: "Buongiorno a tutti, iniziamo lo staff mensile. Abbiamo quattro punti: la nuova tutor, le aule del sabato, il pannello Genio e le azioni." },
      { t: 42, speaker: "antonio", text: "Prima di partire: le presenze di novembre sono tutte registrate, manca solo il turno di giovedì pomeriggio." },
      { t: 105, speaker: "luca", text: "Perfetto, lo chiudiamo a fine riunione. Passo al primo punto." },
      { t: 300, speaker: "luca", text: "Dal 12 gennaio arriva una nuova tutor di matematica. Copre analisi per le quarte e il supporto alle medie." },
      { t: 372, speaker: "maria", text: "Possiamo affiancarla nelle prime due settimane, così conosce le postazioni e i gruppi." },
      { t: 455, speaker: "luca", text: "Bene. Antonio, puoi preparare il calendario dell'affiancamento?" },
      { t: 480, speaker: "antonio", text: "Sì, entro venerdì lo trovate nel pannello." },
      { t: 780, speaker: "maria", text: "Per le aule del sabato: la postazione 3 è sempre occupata fino alle undici, serve una turnazione." },
      { t: 861, speaker: "antonio", text: "Propongo di spostare i gruppi di metodo di studio nello studio grande, che il sabato è libero." },
      { t: 940, speaker: "luca", text: "Ottimo, facciamo una prova per tre sabati e poi verifichiamo l'occupazione." },
      { t: 1380, speaker: "luca", text: "Sul pannello Genio voglio vedere subito il margine libero reale e le scadenze della settimana." },
      { t: 1450, speaker: "antonio", text: "Le scadenze sono già monitorate. Il margine lo calcoliamo ogni mattina alle otto e quaranta." },
      { t: 1980, speaker: "luca", text: "Riepilogo delle azioni: calendario dell'affiancamento, prova delle aule del sabato, aggiornamento del pannello. Grazie a tutti." },
    ],
    comments: [
      {
        id: "c-staff-1",
        authorId: "luca",
        text: "@Antonio Colucci questa è la sezione di cui parlavo: da qui si decide la turnazione delle aule del sabato.",
        at: 780,
        when: "2 ore fa",
        replies: [
          {
            id: "c-staff-1a",
            authorId: "antonio",
            text: "Visto Luca, preparo la bozza del calendario dei sabati entro venerdì.",
            at: null,
            when: "1 ora fa",
            replies: [],
          },
        ],
      },
      {
        id: "c-staff-2",
        authorId: "maria",
        text: "Per l'affiancamento della nuova tutor posso mettere a disposizione i miei gruppi del martedì.",
        at: 372,
        when: "ieri",
        replies: [],
      },
    ],
  },
  {
    id: "VID-KICKOFF",
    title: "Kickoff Monitor Braggio 2.0",
    date: at("21/11/2026"),
    duration: 3130,
    source: "Studio",
    tags: ["GENIO", "LBC"],
    stage: "pronto",
    progress: 100,
    speakers: ["luca", "antonio", "piero"],
    chapters: [
      { t: 0, title: "Obiettivi del progetto" },
      { t: 420, title: "Dashboard di monitoraggio" },
      { t: 1260, title: "API e dati" },
      { t: 2160, title: "Tempistiche e sprint" },
    ],
    transcript: [
      { t: 0, speaker: "luca", text: "Iniziamo il kickoff di Monitor Braggio 2.0. L'obiettivo è una dashboard che mostri a colpo d'occhio lo stato dello studio." },
      { t: 150, speaker: "antonio", text: "Parto da cosa abbiamo già: le API per postazioni, riunioni e scadenze sono pronte e documentate." },
      { t: 420, speaker: "luca", text: "Vorrei una sola schermata, senza menu da attraversare: dall'ellisse si apre quello che serve." },
      { t: 610, speaker: "piero", text: "Dal lato tutor servono le postazioni occupate e i turni della settimana, il resto lo guardo raramente." },
      { t: 1260, speaker: "antonio", text: "I dati arrivano dal NAS ogni notte. Per le riunioni usiamo le trascrizioni già generate in locale." },
      { t: 1540, speaker: "luca", text: "Le trascrizioni devono essere leggibili qui dentro, con i commenti dei colleghi sotto il video." },
      { t: 2160, speaker: "antonio", text: "Propongo tre sprint: interfaccia base, archivio video, poi notifiche e menzioni." },
      { t: 2600, speaker: "luca", text: "Va bene. Ridisegno della dashboard entro dicembre, poi si parte con gli sprint." },
    ],
    comments: [],
  },
  {
    id: "V-1",
    title: "Metodo di studio, scuola media",
    date: at("01/12/2026"),
    duration: 3120,
    source: "Zoom",
    tags: ["GENIO"],
    stage: "trascrizione",
    progress: 68,
    speakers: ["piero", "maria"],
    chapters: [],
    /* Trascrizione in corso: coperto solo il 68% iniziale della registrazione. */
    transcript: [
      { t: 0, speaker: "piero", text: "Benvenuti alla lezione di metodo di studio. Oggi lavoriamo su come organizzare una settimana di compiti." },
      { t: 240, speaker: "maria", text: "Cominciamo dagli appunti: un foglio per materia e una riga di sintesi alla fine di ogni lezione." },
      { t: 700, speaker: "piero", text: "Poi il piano settimanale: due blocchi da quaranta minuti al giorno, con una pausa vera in mezzo." },
      { t: 1250, speaker: "maria", text: "Per le verifiche conviene ripassare a distanza di un giorno, tre giorni e una settimana." },
      { t: 1800, speaker: "piero", text: "Proviamo adesso a costruire insieme il piano della prossima settimana." },
    ],
    comments: [],
  },
  {
    id: "V-2",
    title: "Corso fisica, onda e suono",
    date: at("30/11/2026"),
    duration: 2280,
    source: "Archivio NAS",
    tags: ["GENIO"],
    stage: "catalogazione",
    progress: 41,
    speakers: ["maria"],
    chapters: [],
    transcript: [
      { t: 0, speaker: "maria", text: "Oggi parliamo di onde: che cosa si propaga davvero quando un'onda attraversa un mezzo." },
      { t: 380, speaker: "maria", text: "Frequenza e lunghezza d'onda sono legate dalla velocità: se una cresce, l'altra diminuisce." },
      { t: 900, speaker: "maria", text: "Il suono è un'onda longitudinale: le molecole oscillano nella stessa direzione in cui l'onda avanza." },
      { t: 1500, speaker: "maria", text: "Facciamo un esercizio: calcoliamo la lunghezza d'onda di un la a quattrocentoquaranta hertz." },
    ],
    comments: [],
  },
  {
    id: "V-3",
    title: "QBR LBC, novembre",
    date: at("03/12/2026"),
    duration: 3660,
    source: "Caricato oggi",
    tags: ["LBC"],
    stage: "coda",
    progress: 0,
    speakers: ["luca", "antonio"],
    chapters: [],
    transcript: [],
    comments: [],
  },
];


/* ── Altre registrazioni dell'archivio (segnaposto di trascrizione brevi) ── */

const seg = (t: number, speaker: string, text: string): TranscriptSegment => ({ t, speaker, text });

function archiveClip(
  id: string,
  title: string,
  date: string,
  duration: number,
  source: string,
  tags: TagId[],
  speakers: string[],
  chapters: Chapter[],
  transcript: TranscriptSegment[],
): ArchiveVideo {
  return { id, title, date, duration, source, tags, stage: "pronto", progress: 100, speakers, chapters, transcript, comments: [] };
}

ARCHIVE_VIDEOS.push(
  archiveClip("VID-ZOOM-MAT", "Matematica, analisi 4ª superiore", at("26/11/2026"), 3540, "Zoom B", ["GENIO"], ["luca", "maria"],
    [{ t: 0, title: "Ripasso dei limiti" }, { t: 1200, title: "Derivate: esercizi guidati" }, { t: 2700, title: "Domande finali" }],
    [seg(0, "maria", "Ripartiamo dai limiti notevoli, poi passiamo alle derivate."), seg(1200, "maria", "Proviamo la regola del quoziente su tre esercizi."), seg(2700, "luca", "Se avete dubbi scrivete nella chat, rispondo entro sera.")]),
  archiveClip("VID-FISICA-1", "Fisica applicata, ripetizione", at("25/11/2026"), 3300, "Zoom A", ["GENIO"], ["maria", "piero"],
    [{ t: 0, title: "Cinematica" }, { t: 1500, title: "Dinamica" }],
    [seg(0, "maria", "Oggi rivediamo il moto uniformemente accelerato."), seg(1500, "piero", "Passiamo ai tre principi della dinamica con un esempio reale.")]),
  archiveClip("VID-METODO", "Metodo di studio, ciclo base", at("24/11/2026"), 2700, "Sala rossa, R3", ["GENIO"], ["piero"],
    [{ t: 0, title: "Pianificare la settimana" }, { t: 1300, title: "Pause e ripasso" }],
    [seg(0, "piero", "Il metodo parte da un piano: poche attività, chiare, a orari fissi."), seg(1300, "piero", "Il ripasso funziona se distanziato, non se compresso la sera prima.")]),
  archiveClip("VID-LBC-OKR", "LBC · obiettivi del trimestre", at("20/11/2026"), 1980, "Studio", ["LBC"], ["luca", "antonio"],
    [{ t: 0, title: "Risultati del trimestre" }, { t: 900, title: "Obiettivi di gennaio" }],
    [seg(0, "luca", "Il catalogo video è in linea, il margine è sopra la previsione."), seg(900, "antonio", "Per gennaio propongo tre obiettivi misurabili.")]),
  archiveClip("VID-COLLAB", "Colloquio nuova tutor di matematica", at("18/11/2026"), 2400, "Zoom A", ["GENIO"], ["luca", "elena"],
    [{ t: 0, title: "Presentazione" }, { t: 1100, title: "Lezione di prova" }],
    [seg(0, "elena", "Insegno da otto anni, soprattutto a studenti delle superiori."), seg(1100, "luca", "Facciamo una lezione di prova di venti minuti, poi decidiamo.")]),
  archiveClip("VID-FISCO", "Scadenze fiscali di dicembre", at("12/11/2026"), 1500, "Studio", ["PIVA"], ["luca", "antonio"],
    [{ t: 0, title: "F24 in scadenza" }, { t: 800, title: "Ritenute dei tutor" }],
    [seg(0, "antonio", "Il 16 dicembre abbiamo gli F24, il totale è già riconciliato."), seg(800, "luca", "Le ritenute dei tutor le preparo con il commercialista.")]),
);

/* ── Video social: quelli realizzati e le bozze ─────────────────────── */

function socialClip(
  id: string,
  title: string,
  date: string,
  duration: number,
  tags: TagId[],
  social: SocialInfo,
  line: string,
): ArchiveVideo {
  return {
    id,
    title,
    date,
    duration,
    source: social.platform,
    tags,
    stage: "pronto",
    progress: 100,
    speakers: ["luca"],
    chapters: [{ t: 0, title: "Inizio" }],
    transcript: [seg(0, "luca", line)],
    comments: [],
    social,
  };
}

export const SOCIAL_VIDEOS: ArchiveVideo[] = [
  socialClip("SOC-1", "Come organizzare lo studio in una settimana", at("03/12/2026"), 58, ["GENIO"],
    { platform: "Instagram", status: "pubblicato", views: 12430 }, "Tre mosse semplici per pianificare lo studio senza ansia."),
  socialClip("SOC-2", "Un giorno in studio con i tutor", at("28/11/2026"), 74, ["GENIO"],
    { platform: "TikTok", status: "pubblicato", views: 8920 }, "Dietro le quinte: aule, tutor e quel caffè delle nove."),
  socialClip("SOC-3", "Perché abbiamo cambiato il metodo di ripasso", at("21/11/2026"), 312, ["GENIO"],
    { platform: "YouTube", status: "pubblicato", views: 3180 }, "Abbiamo spostato il ripasso dalla sera prima a tre sessioni distanziate."),
  socialClip("SOC-4", "Trimestre LBC in 90 secondi", at("09/12/2026"), 92, ["LBC"],
    { platform: "LinkedIn", status: "in-revisione", planned: at("14/12/2026") }, "Numeri e risultati del trimestre, in un minuto e mezzo."),
  socialClip("SOC-5", "Open day di gennaio · teaser", at("10/12/2026"), 41, ["GENIO"],
    { platform: "Instagram", status: "bozza", planned: "da definire" }, "Porte aperte il 17 gennaio: vieni a vedere le aule."),
  socialClip("SOC-6", "Tutor di matematica: le domande più frequenti", at("05/12/2026"), 205, ["GENIO"],
    { platform: "YouTube", status: "bozza", planned: "da definire" }, "Le cinque domande che ci fanno più spesso, con risposta."),
];

export const STAGE_LABEL: Record<ArchiveVideo["stage"], string> = {
  pronto: "Pronto",
  trascrizione: "Trascrizione in corso",
  catalogazione: "Catalogazione AI",
  coda: "In coda",
};

/* ── Utilità ────────────────────────────────────────────────────────── */

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`
    : `${m}:${String(r).padStart(2, "0")}`;
}

/* Nomi menzionabili: nome completo e solo nome (se univoco), i più lunghi prima. */
const MENTION_NAMES = (() => {
  const firsts = TEAM.map((m) => m.name.split(" ")[0]);
  const unique = firsts.filter((f, i) => firsts.indexOf(f) === i && firsts.filter((x) => x === f).length === 1);
  return [...TEAM.map((m) => m.name), ...unique].sort((a, b) => b.length - a.length);
})();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* Spezza il testo: gli indici dispari sono i nomi menzionati. */
export const MENTION_SPLIT = new RegExp(`@(${MENTION_NAMES.map(escapeRe).join("|")})(?![\\p{L}])`, "gu");

export function memberByMention(name: string): TeamMember | undefined {
  return TEAM.find((m) => m.name === name) ?? TEAM.find((m) => m.name.split(" ")[0] === name);
}

/* Colleghi menzionati in un testo (senza doppioni). */
export function mentionedIds(text: string): string[] {
  const ids = new Set<string>();
  for (const m of text.matchAll(MENTION_SPLIT)) {
    const member = memberByMention(m[1]);
    if (member) ids.add(member.id);
  }
  return [...ids];
}
