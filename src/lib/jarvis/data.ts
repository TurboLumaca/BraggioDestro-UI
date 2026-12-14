/*
  Dati fittizi del mockup · coerenza garantita con la SRS JARVIS v1.0:
  4 Entità (LBC_HOLDING, GENIO_SRL, PIVA_TITOLARE, PRIVATO), 3 ruoli
  (OWNER, SEGRETERIA, TUTOR), formati italiani, orario Roma.
  Scenario: oggi è mercoledì 03/12/2026, vista OWNER.
*/

/* ── Entità (Sezione 2.1 SRS) ───────────────────────────────────────── */

export type EntityId = "TUTTI" | "LBC_HOLDING" | "GENIO_SRL" | "PIVA_TITOLARE" | "PRIVATO";

export interface Entity {
  id: EntityId;
  label: string;
  short: string;
  color: string; // dot colore, dalla palette
  balance: number; // saldo cassa di contesto
}

export const ENTITIES: Entity[] = [
  { id: "TUTTI", label: "Tutti i perimetri", short: "Tutti", color: "#0B3B8C", balance: 73_540 },
  { id: "GENIO_SRL", label: "Genio Studio Lab S.r.l.", short: "Genio", color: "#1D5CD6", balance: 48_320 },
  { id: "LBC_HOLDING", label: "LBC (Holding Pura)", short: "LBC", color: "#94A3B8", balance: 12_150 },
  { id: "PIVA_TITOLARE", label: "P.IVA individuale", short: "P.IVA", color: "#242830", balance: 7_840 },
  { id: "PRIVATO", label: "Sfera privata del Titolare", short: "Privato", color: "#F59E0B", balance: 5_230 },
];

/* ── Tag dei perimetri (alpha, modello Notion: un solo utente Owner) ───
   I 4 perimetri NON sono un contesto da selezionare: sono TAG che
   etichettano ogni informazione. La vista di default è la visione
   d'insieme (tutti i tag attivi); il filtro mostra solo alcuni tag. */

export type TagId = "LBC" | "GENIO" | "PIVA" | "PRIVATO";

export interface PerimeterTag {
  id: TagId;
  label: string;
  short: string;
  color: string; // dot colore, dalla palette
}

export const PERIMETER_TAGS: PerimeterTag[] = [
  { id: "LBC", label: "LBC (Holding)", short: "LBC", color: "#94A3B8" },
  { id: "GENIO", label: "Genio Studio Lab", short: "Genio", color: "#1D5CD6" },
  { id: "PIVA", label: "P.IVA individuale", short: "P.IVA", color: "#242830" },
  { id: "PRIVATO", label: "Privato", short: "Privato", color: "#F59E0B" },
];

export const ALL_TAG_IDS: TagId[] = PERIMETER_TAGS.map((t) => t.id);

export const ENTITY_OF_TAG: Record<TagId, EntityId> = {
  LBC: "LBC_HOLDING",
  GENIO: "GENIO_SRL",
  PIVA: "PIVA_TITOLARE",
  PRIVATO: "PRIVATO",
};

/** Mappa inversa: entità → tag (per etichettare contatti e simili). */
export const TAG_OF_ENTITY: Record<EntityId, TagId> = {
  LBC_HOLDING: "LBC",
  GENIO_SRL: "GENIO",
  PIVA_TITOLARE: "PIVA",
  PRIVATO: "PRIVATO",
  TUTTI: "GENIO", // TUTTI non è un tag: mai usato come etichetta
};

/* ── Finanza: doppia cornice (Saldo + Uscite certe + Margine libero) ── */

export interface FinanceFrame {
  entityId: EntityId;
  saldo: number;
  usciteCerte: number;
  margineLibero: number;
  variazioneMese: number;
  variazionePct: number;
  trend: number[];
  componentiUscite: Array<{ label: string; amount: number; due: string }>;
  chips: { sede: string; periodo: string };
  aggiornamento: string;
}

/** Serie base Genio, scalata per gli altri perimetri nel mockup. */
const TREND_BASE = [
  46_120, 46_120, 46_540, 46_540, 46_900, 46_900, 46_900, 47_260, 47_260, 46_780,
  46_780, 47_050, 47_050, 47_050, 47_410, 47_410, 47_120, 47_120, 47_120, 47_580,
  47_580, 47_930, 47_930, 47_930, 47_640, 47_640, 47_980, 48_020, 48_020, 48_320,
];

function scaledTrend(ratio: number): number[] {
  return TREND_BASE.map((v) => Math.round((v * ratio) / 10) * 10);
}

export const FINANCE_BY_ENTITY: Record<EntityId, FinanceFrame> = {
  GENIO_SRL: {
    entityId: "GENIO_SRL",
    saldo: 48_320.0,
    usciteCerte: 21_450.0,
    margineLibero: 26_870.0,
    variazioneMese: 3_140.0,
    variazionePct: 6.9,
    trend: TREND_BASE,
    componentiUscite: [
      { label: "F24 IVA + contributi", amount: 8_240.0, due: "16/12/2026" },
      { label: "Compenso amministratore", amount: 4_200.0, due: "31/12/2026" },
      { label: "Rimborsi spese previsti", amount: 4_000.0, due: "continuativo" },
      { label: "Ritenute collaboratori", amount: 3_150.0, due: "16/12/2026" },
      { label: "Abbonamenti e licenze", amount: 1_860.0, due: "vari" },
    ],
    chips: { sede: "Genio Studio Lab", periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  },
  LBC_HOLDING: {
    entityId: "LBC_HOLDING",
    saldo: 12_150.0,
    usciteCerte: 4_500.0,
    margineLibero: 7_650.0,
    variazioneMese: 820.0,
    variazionePct: 7.2,
    trend: scaledTrend(12_150 / 48_320),
    componentiUscite: [
      { label: "Spese dedicate LBC", amount: 3_400.0, due: "continuativo" },
      { label: "Abbonamenti catalogo video", amount: 800.0, due: "05/12/2026" },
      { label: "Consulenze previste", amount: 300.0, due: "vari" },
    ],
    chips: { sede: "LBC Holding", periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  },
  PIVA_TITOLARE: {
    entityId: "PIVA_TITOLARE",
    saldo: 7_840.0,
    usciteCerte: 2_780.0,
    margineLibero: 5_060.0,
    variazioneMese: 640.0,
    variazionePct: 8.9,
    trend: scaledTrend(7_840 / 48_320),
    componentiUscite: [
      { label: "Contributi INPS", amount: 1_380.0, due: "16/12/2026" },
      { label: "F24 attività individuale", amount: 900.0, due: "16/12/2026" },
      { label: "Rimborsi da corrispondere", amount: 500.0, due: "continuativo" },
    ],
    chips: { sede: "P.IVA Titolare", periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  },
  PRIVATO: {
    entityId: "PRIVATO",
    saldo: 5_230.0,
    usciteCerte: 2_512.0,
    margineLibero: 2_718.0,
    variazioneMese: -310.0,
    variazionePct: -5.6,
    trend: scaledTrend(5_230 / 48_320),
    componentiUscite: [
      { label: "Affitti (Ufficio, Vicolo Gioia, Garage)", amount: 1_850.0, due: "15/12/2026" },
      { label: "Polizze", amount: 400.0, due: "vari" },
      { label: "TARI", amount: 212.0, due: "20/12/2026" },
      { label: "Utenze", amount: 50.0, due: "vari" },
    ],
    chips: { sede: "Sfera privata", periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  },
  TUTTI: {
    entityId: "TUTTI",
    saldo: 73_540.0,
    usciteCerte: 31_242.0,
    margineLibero: 42_298.0,
    variazioneMese: 4_290.0,
    variazionePct: 6.2,
    trend: scaledTrend(73_540 / 48_320),
    componentiUscite: [
      { label: "F24 IVA + contributi (Genio)", amount: 8_240.0, due: "16/12/2026" },
      { label: "Compenso amministratore (Genio)", amount: 4_200.0, due: "31/12/2026" },
      { label: "Spese dedicate LBC", amount: 3_400.0, due: "continuativo" },
      { label: "Ritenute collaboratori (Genio)", amount: 3_150.0, due: "16/12/2026" },
      { label: "Contributi INPS (P.IVA)", amount: 1_380.0, due: "16/12/2026" },
    ],
    chips: { sede: "Tutti i perimetri", periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  },
};

/* Frame finanziario combinato sui tag attivi: con tutti i tag attivi è la
   visione d'insieme (TUTTI); con un sottoinsieme somma saldi e uscite e
   fonde le componenti. Così la cornice Saldo/Uscite/Margine reagisce al
   filtro senza alcuno switcher di contesto. */
export function financeFrameForTags(tags: TagId[]): FinanceFrame {
  const active = PERIMETER_TAGS.filter((t) => tags.includes(t.id));
  if (active.length === 0 || active.length === PERIMETER_TAGS.length) {
    return FINANCE_BY_ENTITY.TUTTI;
  }
  const frames = active.map((t) => FINANCE_BY_ENTITY[ENTITY_OF_TAG[t.id]]);
  if (frames.length === 1) return frames[0];
  const saldo = frames.reduce((s, f) => s + f.saldo, 0);
  const usciteCerte = frames.reduce((s, f) => s + f.usciteCerte, 0);
  const variazioneMese = frames.reduce((s, f) => s + f.variazioneMese, 0);
  const componentiUscite = frames
    .flatMap((f) => f.componentiUscite)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);
  return {
    entityId: "TUTTI",
    saldo,
    usciteCerte,
    margineLibero: saldo - usciteCerte,
    variazioneMese,
    variazionePct: Math.round((variazioneMese / saldo) * 1000) / 10,
    trend: scaledTrend(saldo / 48_320),
    componentiUscite,
    chips: { sede: active.map((t) => t.short).join(" + "), periodo: "Prossimi 30 giorni" },
    aggiornamento: "03/12/2026 08:47",
  };
}

/* ── Scadenze (modello a tre stadi: cosa / perché / cosa fare) ──────── */

export type UrgencyLevel = "critica" | "attenzione" | "pianificata";

export interface Deadline {
  id: string;
  title: string;
  entity: EntityId;
  entityShort: string;
  amount: number;
  due: string; // GG/MM/AAAA
  daysLeft: number;
  level: UrgencyLevel;
  what: string;
  why: string;
  action: string;
}

export const DEADLINES: Deadline[] = [
  {
    id: "DL-1",
    title: "Nota spese novembre da approvare",
    entity: "GENIO_SRL",
    entityShort: "Genio",
    amount: 486.3,
    due: "05/12/2026",
    daysLeft: 2,
    level: "critica",
    what: "La nota spese mensile Genio → Titolare (486,30 €, 9 spese) è pronta da 2 giorni e non è stata ancora approvata.",
    why: "L'approvazione è necessaria per includere le spese anticipate nel rimborso di dicembre; scade la finestra di consuntivo.",
    action: "Apri la nota spese → verifica le 9 spese → firma per l'approvazione.",
  },
  {
    id: "DL-2",
    title: "F24 IVA + contributi",
    entity: "GENIO_SRL",
    entityShort: "Genio",
    amount: 8_240.0,
    due: "16/12/2026",
    daysLeft: 13,
    level: "attenzione",
    what: "F24 trimestrale per 8.240,00 € con scadenza 16/12/2026.",
    why: "Comprende IVA di novembre e contributi; il pagamento tocca il margine di cassa dei prossimi 30 giorni.",
    action: "Apri F24 → verifica le rate → programma il pagamento dal conto Genio.",
  },
  {
    id: "DL-3",
    title: "Ritenute collaboratori",
    entity: "GENIO_SRL",
    entityShort: "Genio",
    amount: 3_150.0,
    due: "16/12/2026",
    daysLeft: 13,
    level: "attenzione",
    what: "Ritenute sui compensi dei tutor per 3.150,00 €.",
    why: "Versamento cumulato con il F24 del 16/12: considerato nelle uscite certe a 30 giorni.",
    action: "Verifica i quadri ritenute → conferma il versamento unito.",
  },
  {
    id: "DL-4",
    title: "Contributi INPS P.IVA",
    entity: "PIVA_TITOLARE",
    entityShort: "P.IVA",
    amount: 1_380.0,
    due: "16/12/2026",
    daysLeft: 13,
    level: "attenzione",
    what: "Contributo fisso da pagare entro il 16/12/2026.",
    why: "Seconda rata dell'anno per l'attività individuale del Titolare.",
    action: "Verifica l'avviso → imposta l'addebito sul conto P.IVA.",
  },
  {
    id: "DL-5",
    title: "Affitto Ufficio, dicembre",
    entity: "PRIVATO",
    entityShort: "Privato",
    amount: 1_100.0,
    due: "15/12/2026",
    daysLeft: 12,
    level: "pianificata",
    what: "Canone di dicembre per l'Ufficio (1.100,00 €).",
    why: "Addebito ricorrente già programmato; nessuna azione richiesta se il saldo copre l'importo.",
    action: "Controlla che il conto privato copra l'addebito del 15/12.",
  },
  {
    id: "DL-6",
    title: "TARI, saldo annuo",
    entity: "PRIVATO",
    entityShort: "Privato",
    amount: 212.4,
    due: "20/12/2026",
    daysLeft: 17,
    level: "pianificata",
    what: "Seconda rata TARI per 212,40 € (già acquisita la prima).",
    why: "Scadenza tributaria della sfera privata, senza rilevanza IVA.",
    action: "Programma il pagamento entro il 20/12.",
  },
];

/* ── Operatività: riunioni di oggi + postazioni ─────────────────────── */

export interface Meeting {
  id: string;
  time: string;
  title: string;
  tutor: string;
  place: string;
  duration: string;
  state: "in-corso" | "prossima" | "confermata" | "da-spostare";
  tags: TagId[];
}

export const MEETINGS_TODAY: Meeting[] = [
  {
    id: "M-1",
    time: "09:30",
    title: "Fisica applicata, ripetizione",
    tutor: "Maria Ricci",
    place: "Zoom A",
    duration: "60 min",
    state: "confermata",
    tags: ["GENIO"],
  },
  {
    id: "M-2",
    time: "11:00",
    title: "Metodo di studio, ciclo base",
    tutor: "Piero Conti",
    place: "Postazione 3",
    duration: "90 min",
    state: "in-corso",
    tags: ["GENIO"],
  },
  {
    id: "M-3",
    time: "14:30",
    title: "Riunione operativa Genio",
    tutor: "Team Genio",
    place: "Studio",
    duration: "45 min",
    state: "prossima",
    tags: ["GENIO", "PIVA"],
  },
  {
    id: "M-4",
    time: "16:15",
    title: "Matematica, analisi 4ª",
    tutor: "Luca Bianchi",
    place: "Zoom B",
    duration: "60 min",
    state: "da-spostare",
    tags: ["GENIO"],
  },
];

export const OPERATIONS = {
  postazioniAttive: 5,
  postazioniTotali: 7,
  occupancySettimana: 78,
  tutorAttivi: 9,
  tutorTotali: 11,
  riunioniOggi: MEETINGS_TODAY.length,
  eventiMese: 3,
  ring: [
    { label: "Postazioni occupate", value: 5, maxValue: 7, color: "#0B3B8C" },
    { label: "Occupazione settimana", value: 78, maxValue: 100, color: "#1D5CD6" },
    { label: "Tutor attivi", value: 9, maxValue: 11, color: "#94A3B8" },
  ],
};

/* ── Pipeline video NAS (Faster-Whisper + catalogazione AI) ─────────── */

export interface VideoJob {
  id: string;
  title: string;
  stage: "trascrizione" | "catalogazione" | "coda" | "pronto";
  progress: number; // 0-100
  meta: string;
}

export const VIDEO_PIPELINE = {
  storageUsed: 3.84, // TB
  storageTotal: 8,
  catalogati: 2_146,
  totaleVideo: 2_531,
  inCoda: 11,
  inElaborazione: 3,
  completatiOggi: 6,
  youtubeMese: 12,
  youtubeInAttesa: 3,
  jobs: [
    {
      id: "V-1",
      title: "Metodo di studio, scuola media",
      stage: "trascrizione",
      progress: 68,
      meta: "Registrato il 01/12, 52 min, Zoom",
    },
    {
      id: "V-2",
      title: "Corso fisica, onda e suono",
      stage: "catalogazione",
      progress: 41,
      meta: "Archivio NAS, 38 min, in locale",
    },
    {
      id: "V-3",
      title: "QBR LBC, novembre",
      stage: "coda",
      progress: 0,
      meta: "Caricato oggi, 61 min",
    },
  ] as VideoJob[],
};

/* ── Avviso di sistema (modello a tre stadi) ────────────────────────── */

export const SYSTEM_ALERT = {
  level: "critica" as const,
  title: "Ritardo approvazione nota spese",
  what: "La nota spese di novembre (486,30 €) attende l'approvazione dal 01/12.",
  why: "Oltre il 05/12 le spese slittano al rimborso di gennaio con disagio per i tutor.",
  action: "Apri la nota spese e approva, oppure delega alla segreteria.",
};

/* ── Stato infrastruttura (barra di fondo pagina) ───────────────────── */

export const INFRA = [
  { label: "Server 24/7", value: "online", ok: true },
  { label: "NAS", value: "3,84 / 8 TB", ok: true },
  { label: "SDI fatture", value: "sinc. 08:41", ok: true },
  { label: "Zoom", value: "connesso", ok: true },
  { label: "Backup", value: "completato 03:00", ok: true },
  { label: "Trascrizioni locale", value: "GPU libera 62%", ok: true },
];

/* ── Command Palette (Ctrl+K): ricerca unificata ────────────────────── */

export interface CommandEntry {
  group: string;
  label: string;
  hint: string;
  keywords?: string;
}

export const COMMANDS: CommandEntry[] = [
  { group: "Azioni rapide", label: "Registra una spesa", hint: "foto da Telegram o modulo web" },
  { group: "Azioni rapide", label: "Nuova nota spese Genio", hint: "mensile Genio → Titolare" },
  { group: "Azioni rapide", label: "Prepara pubblicazione YouTube", hint: "titolo, descrizione, capitoli" },
  { group: "Azioni rapide", label: "Parla con JARVIS a voce", hint: "assistente Owner" },
  { group: "Navigazione", label: "Vai a Soldi", hint: "liquidità, fisco, costi fissi, rimborsi" },
  { group: "Navigazione", label: "Vai a Ufficio e collaboratori", hint: "postazioni, contatti, eventi" },
  { group: "Navigazione", label: "Vai a Riunioni", hint: "future, note, archivio video" },
  { group: "Navigazione", label: "Vai a Progetti", hint: "monitor Braggio 2.0" },
  { group: "Contatti", label: "Maria Ricci", hint: "tutor, fisica, 32 eventi", keywords: "tutor fisica ricci" },
  { group: "Contatti", label: "Piero Conti", hint: "studente, metodo di studio", keywords: "studente conti" },
  { group: "Contatti", label: "Luca Bianchi", hint: "tutor, matematica", keywords: "tutor matematica" },
  { group: "Contatti", label: "Elena Ferrari", hint: "cliente LBC, contratto 2026", keywords: "lbc cliente" },
  { group: "Fatture SDI", label: "FT-2026-118, 2.400,00 €", hint: "Cliente Meridiana, emessa 28/11", keywords: "fattura genio" },
  { group: "Fatture SDI", label: "FT-2026-119, 860,00 €", hint: "Studio Russo, emessa 01/12", keywords: "fattura genio" },
  { group: "Fatture SDI", label: "FT-2026-114, 4.180,00 €", hint: "LBC, dividendi consulenza", keywords: "fattura lbc" },
  { group: "Archivio video", label: "Metodo di studio, scuola media", hint: "01/12, trascrizione 68%", keywords: "lezione zoom" },
  { group: "Archivio video", label: "Corso fisica, onda e suono", hint: "NAS, catalogazione 41%", keywords: "lezione fisica" },
  { group: "Archivio video", label: "QBR LBC, novembre", hint: "oggi, in coda", keywords: "riunione lbc" },
];

/* ── Postazioni (7 totale: 4 postazioni + 3 aule, SRS RF-3) ──────────── */

export type StationState = "occupata" | "prenotata" | "libera";

export interface Station {
  id: string;
  label: string;
  kind: "postazione" | "aula";
  state: StationState;
  detail: string;
  tags: TagId[];
}

export const STATIONS: Station[] = [
  { id: "P1", label: "Postazione 1", kind: "postazione", state: "occupata", detail: "Elena Ferrari, consultazione LBC, fino 12:00", tags: ["GENIO", "LBC"] },
  { id: "P2", label: "Postazione 2", kind: "postazione", state: "occupata", detail: "Preparazione materiale didattico", tags: ["GENIO"] },
  { id: "P3", label: "Postazione 3", kind: "postazione", state: "occupata", detail: "Metodo di studio, Piero Conti, in corso fino 12:30", tags: ["GENIO"] },
  { id: "P4", label: "Postazione 4", kind: "postazione", state: "prenotata", detail: "Riunione operativa Genio, 14:30", tags: ["GENIO"] },
  { id: "A1", label: "Aula 1", kind: "aula", state: "prenotata", detail: "Piero Conti, proiettore, 16:45–18:30", tags: ["GENIO"] },
  { id: "A2", label: "Aula 2", kind: "aula", state: "libera", detail: "Disponibile per prenotazioni", tags: ["GENIO"] },
  { id: "A3", label: "Aula 3", kind: "aula", state: "libera", detail: "Disponibile per prenotazioni", tags: ["GENIO"] },
];

/* ── CRM: contatti chiave e fatture SDI recenti (mockup coerente) ───── */

export interface CrmContact {
  id: string;
  name: string;
  role: string;
  entity: EntityId;
  events: string;
}

export const CRM_CONTACTS: CrmContact[] = [
  { id: "C-1", name: "Maria Ricci", role: "Tutor, Fisica applicata", entity: "GENIO_SRL", events: "32 eventi mese" },
  { id: "C-2", name: "Piero Conti", role: "Studente, Metodo di studio", entity: "GENIO_SRL", events: "2 sessioni settimana" },
  { id: "C-3", name: "Luca Bianchi", role: "Tutor, Matematica", entity: "GENIO_SRL", events: "18 eventi mese" },
  { id: "C-4", name: "Elena Ferrari", role: "Cliente LBC, contratto 2026", entity: "LBC_HOLDING", events: "4 eventi mese" },
];

export interface SdiInvoice {
  id: string;
  subject: string;
  amount: number;
  issued: string;
  status: "accettata" | "in-invio" | "da-registrare";
}

export const SDI_INVOICES: SdiInvoice[] = [
  { id: "FT-2026-119", subject: "Studio Russo", amount: 860.0, issued: "01/12/2026", status: "in-invio" },
  { id: "FT-2026-118", subject: "Cliente Meridiana", amount: 2_400.0, issued: "28/11/2026", status: "accettata" },
  { id: "FT-2026-114", subject: "LBC, dividendi consulenza", amount: 4_180.0, issued: "21/11/2026", status: "accettata" },
];

/* ── Sidebar (gerarchia sezioni ▸ sottocategorie, vista OWNER) ──────── */

export interface NavItem {
  id: string;
  label: string;
  badge?: string;
  badgeTone?: "critica" | "attenzione" | "neutro";
  /** Voce non ancora disponibile: si vede, ma non si apre. */
  comingSoon?: boolean;
}

export interface NavSection {
  id: string;
  label: string;
  /** Sottocategorie: nell'ellisse vivono sull'anello interno, nella barra
      laterale sono le voci indentate sotto la sezione madre. */
  subs: NavItem[];
}

export const NAV_TREE: NavSection[] = [
  {
    id: "soldi",
    label: "Soldi",
    subs: [
      { id: "liquidita", label: "Liquidità" },
      { id: "fisco", label: "Fisco" },
      { id: "costi-fissi", label: "Costi fissi" },
      { id: "rimborsi", label: "Rimborsi" },
    ],
  },
  {
    id: "ufficio",
    label: "Ufficio e collaboratori",
    subs: [
      { id: "postazioni", label: "Postazioni e aule" },
      { id: "collaboratori", label: "Collaboratori e contatti" },
    ],
  },
  {
    id: "riunioni",
    label: "Riunioni",
    subs: [
      { id: "riunioni-future", label: "Riunioni future" },
      { id: "riunioni-note", label: "Note sulle riunioni" },
      { id: "archivio-video", label: "Archivio video", badge: "14", badgeTone: "neutro" },
    ],
  },
  {
    id: "progetti",
    label: "Progetti",
    subs: [{ id: "monitor-braggio", label: "Monitor Braggio 2.0", badge: "Coming soon", badgeTone: "neutro", comingSoon: true }],
  },
];

/* Lookup veloce: id (sezione o sottocategoria) → sezione madre. */
export const NAV_PARENT_OF: Record<string, string> = Object.fromEntries(
  NAV_TREE.flatMap((s) => [
    [s.id, s.id],
    ...s.subs.map((sub) => [sub.id, s.id]),
  ]),
) as Record<string, string>;

/* Voci «Coming soon»: non si aprono da nessuna parte (ruota, barra, palette). */
export function isComingSoon(id: string): boolean {
  return NAV_TREE.some((s) => s.subs.some((sub) => sub.id === id && sub.comingSoon));
}
