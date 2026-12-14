import type { TagId } from "@/lib/jarvis/data";
import { daysUntil } from "./scenario";
import { TUTORS } from "./ufficio";

/*
  Soldi · dati fittizi coerenti con data.ts e con la SRS (sezione 3 e 6.3).
  Quadrature:
  · F24 da pagare: 8.240 + 3.150 + 1.380 + 900 = 13.670 €, le stesse voci
    che data.ts conta tra le uscite certe di Genio e P.IVA;
  · ritenute: compensi dei tutor × 20% = 3.150 € (DL-3);
  · nota spese di novembre: 9 spese per 486,30 € (DL-1);
  · abbonamenti Genio in rinnovo nei prossimi 30 giorni: 1.860 €.
*/

/* ── Fisco: registro F24 (RF-1.7) ───────────────────────────────────── */

export type F24Type = "IVA" | "Imposte" | "Contributi" | "Ritenute";

export interface F24Item {
  id: string;
  title: string;
  type: F24Type;
  entity: string;
  tag: TagId;
  period: string;
  amount: number;
  due: string;
  paidOn?: string;
}

export const F24_REGISTER: F24Item[] = [
  { id: "F24-1", title: "F24 IVA e contributi", type: "IVA", entity: "Genio", tag: "GENIO", period: "novembre 2026", amount: 8_240, due: "16/12/2026" },
  { id: "F24-2", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: "novembre 2026", amount: 3_150, due: "16/12/2026" },
  { id: "F24-3", title: "Contributi INPS", type: "Contributi", entity: "P.IVA", tag: "PIVA", period: "4° trimestre 2026", amount: 1_380, due: "16/12/2026" },
  { id: "F24-4", title: "F24 attività individuale", type: "Imposte", entity: "P.IVA", tag: "PIVA", period: "novembre 2026", amount: 900, due: "16/12/2026" },
  { id: "F24-5", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: "ottobre 2026", amount: 5_960, due: "16/11/2026", paidOn: "14/11/2026" },
  { id: "F24-6", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: "ottobre 2026", amount: 2_870, due: "16/11/2026", paidOn: "14/11/2026" },
  { id: "F24-7", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: "settembre 2026", amount: 5_410, due: "16/10/2026", paidOn: "15/10/2026" },
  { id: "F24-8", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: "settembre 2026", amount: 2_650, due: "16/10/2026", paidOn: "15/10/2026" },
  { id: "F24-9", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: "agosto 2026", amount: 4_120, due: "16/09/2026", paidOn: "15/09/2026" },
];

/** Stato calcolato come nella SRS 6.3: scaduto, in scadenza (entro 7 giorni), da pagare, pagato. */
export type F24State = "pagato" | "scaduto" | "in-scadenza" | "da-pagare";

export function f24State(f: F24Item, paidLocal = false): F24State {
  if (f.paidOn || paidLocal) return "pagato";
  const d = daysUntil(f.due);
  if (d < 0) return "scaduto";
  if (d <= 7) return "in-scadenza";
  return "da-pagare";
}

/** Ritenuta d'acconto di novembre per tutor attivo (RF-1.7.5): aliquota 20%. */
export const RITENUTA_RATE = 0.2;
export const RITENUTE = TUTORS.filter((t) => t.status === "attivo").map((t) => ({
  id: t.id,
  name: t.name,
  base: t.compenso,
  ritenuta: Math.round(t.compenso * RITENUTA_RATE * 100) / 100,
}));

/** Scadenze di un mese, per il calendario del Fisco. */
export interface CalendarMark {
  day: number;
  label: string;
  kind: "fisco" | "altro";
}

export const MONTH_NAMES = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

const DECEMBER_2026: CalendarMark[] = [
  { day: 5, label: "Nota spese novembre da approvare", kind: "altro" },
  { day: 15, label: "Affitti: Ufficio, Vicolo Gioia, Garage", kind: "altro" },
  { day: 16, label: "F24 IVA e contributi, ritenute, INPS, attività individuale", kind: "fisco" },
  { day: 20, label: "TARI, seconda rata", kind: "fisco" },
  { day: 31, label: "Compenso amministratore", kind: "altro" },
];

/** month: 0-11. Dicembre 2026 è scritto a mano; negli altri mesi restano le ricorrenze e gli F24 del registro. */
export function marksForMonth(year: number, month: number): CalendarMark[] {
  if (year === 2026 && month === 11) return DECEMBER_2026;
  const mm = String(month + 1).padStart(2, "0");
  const due = F24_REGISTER.filter((f) => f.due.endsWith(`/${mm}/${year}`));
  const marks: CalendarMark[] = [
    { day: 5, label: `Nota spese ${MONTH_NAMES[(month + 11) % 12]} da approvare`, kind: "altro" },
    { day: 15, label: "Affitti: Ufficio, Vicolo Gioia, Garage", kind: "altro" },
  ];
  if (due.length) marks.push({ day: Number(due[0].due.slice(0, 2)), label: due.map((f) => f.title).join(", "), kind: "fisco" });
  if (year === 2027 && month === 0) marks.push({ day: 31, label: "TARI Ufficio, seconda rata", kind: "fisco" });
  return marks;
}

/* ── Costi fissi (RF-1.3, 1.4, 1.5, 1.6) ────────────────────────────── */

export interface Rent {
  id: string;
  name: string;
  amount: number;
  next: string;
  contractEnd: string;
  revaluation: string;
  tag: TagId;
}

export const RENTS: Rent[] = [
  { id: "R-1", name: "Ufficio", amount: 1_100, next: "15/12/2026", contractEnd: "30/06/2031", revaluation: "ISTAT 75% da 01/09", tag: "PRIVATO" },
  { id: "R-2", name: "Vicolo Gioia", amount: 600, next: "15/12/2026", contractEnd: "31/03/2029", revaluation: "ISTAT 75% da 01/04", tag: "PRIVATO" },
  { id: "R-3", name: "Garage", amount: 150, next: "15/12/2026", contractEnd: "31/12/2027", revaluation: "nessuna", tag: "PRIVATO" },
];

export interface Policy {
  id: string;
  name: string;
  premium: number;
  period: "annuale" | "semestrale";
  expires: string;
  alerts: string;
  tag: TagId;
}

export const POLICIES: Policy[] = [
  { id: "P-1", name: "Moto 1", premium: 180, period: "annuale", expires: "14/12/2026", alerts: "Avvisi 30 e 15 giorni inviati", tag: "PRIVATO" },
  { id: "P-2", name: "Moto 2", premium: 220, period: "annuale", expires: "02/01/2027", alerts: "Avviso 30 giorni inviato oggi alle 08:00", tag: "PRIVATO" },
  { id: "P-3", name: "Auto", premium: 610, period: "annuale", expires: "18/05/2027", alerts: "Primo avviso il 18/04/2027", tag: "PRIVATO" },
  { id: "P-4", name: "Casa", premium: 340, period: "annuale", expires: "09/09/2027", alerts: "Primo avviso il 10/08/2027", tag: "PRIVATO" },
  { id: "P-5", name: "Personale", premium: 420, period: "annuale", expires: "30/03/2027", alerts: "Primo avviso il 28/02/2027", tag: "PRIVATO" },
];

export interface Subscription {
  id: string;
  name: string;
  entity: string;
  tag: TagId;
  amount: number;
  cycle: "mensile" | "annuale";
  renewal: string;
  active: boolean;
}

export const SUBSCRIPTIONS: Subscription[] = [
  { id: "A-1", name: "Catalogo video LBC", entity: "LBC", tag: "LBC", amount: 800, cycle: "mensile", renewal: "05/12/2026", active: true },
  { id: "A-2", name: "Zoom Pro", entity: "Genio", tag: "GENIO", amount: 36, cycle: "mensile", renewal: "08/12/2026", active: true },
  { id: "A-3", name: "Microsoft 365", entity: "Genio", tag: "GENIO", amount: 62.5, cycle: "mensile", renewal: "12/12/2026", active: true },
  { id: "A-4", name: "Adobe Creative Cloud", entity: "Genio", tag: "GENIO", amount: 62, cycle: "mensile", renewal: "20/12/2026", active: true },
  { id: "A-5", name: "Fatturazione elettronica", entity: "Genio", tag: "GENIO", amount: 57.6, cycle: "mensile", renewal: "28/12/2026", active: true },
  { id: "A-6", name: "Backup cloud del NAS", entity: "Genio", tag: "GENIO", amount: 201.9, cycle: "annuale", renewal: "19/12/2026", active: true },
  { id: "A-7", name: "Piattaforma corsi online", entity: "Genio", tag: "GENIO", amount: 1_440, cycle: "annuale", renewal: "22/12/2026", active: true },
  { id: "A-8", name: "Canva Pro", entity: "Genio", tag: "GENIO", amount: 11.99, cycle: "mensile", renewal: "disdetto, attivo fino al 31/12/2026", active: false },
];

export interface Utility {
  id: string;
  name: string;
  tag: TagId;
  /** Importo di una rata e rate all'anno. */
  amount: number;
  perYear: number;
  next: string;
  installment: string;
  note?: string;
}

export const UTILITIES: Utility[] = [
  { id: "U-1", name: "TARI abitazione", tag: "PRIVATO", amount: 212.4, perYear: 2, next: "20/12/2026", installment: "Rata 2 di 2", note: "Rata 1 pagata" },
  { id: "U-2", name: "TARI Ufficio", tag: "PRIVATO", amount: 168, perYear: 2, next: "31/01/2027", installment: "Rata 2 di 2", note: "Rata 1 pagata" },
  { id: "U-3", name: "Luce e acqua del garage", tag: "PRIVATO", amount: 50, perYear: 6, next: "28/12/2026", installment: "Bimestrale" },
];

/** Costo mensile equivalente: mensili + annuali ÷ 12 (RF-1.6.2). */
export const monthlyOf = (amount: number, cycle: "mensile" | "annuale") => (cycle === "mensile" ? amount : amount / 12);

export const ADMIN_FEE = { amount: 4_200, state: "Maturato", due: "31/12/2026", tag: "GENIO" as TagId };

/* ── Rimborsi (RF-1.1, 1.11.3) ──────────────────────────────────────── */

export interface Expense {
  id: string;
  date: string;
  kind: "Ristorante" | "Pedaggio" | "Benzina" | "Albergo" | "Altro";
  merchant: string;
  amount: number;
}

/** Spese anticipate dal Titolare e già confermate: 9 righe, 486,30 €. */
export const NOTA_SPESE_NOVEMBRE: Expense[] = [
  { id: "E-1", date: "03/11/2026", kind: "Ristorante", merchant: "Pranzo con cliente LBC", amount: 48.5 },
  { id: "E-2", date: "06/11/2026", kind: "Pedaggio", merchant: "Autostrada Brescia-Milano", amount: 14.6 },
  { id: "E-3", date: "08/11/2026", kind: "Benzina", merchant: "Distributore, via Emilia", amount: 71.3 },
  { id: "E-4", date: "12/11/2026", kind: "Albergo", merchant: "Notte a Milano, consultazione LBC", amount: 112 },
  { id: "E-5", date: "14/11/2026", kind: "Altro", merchant: "Stampe e cancelleria", amount: 23.9 },
  { id: "E-6", date: "17/11/2026", kind: "Ristorante", merchant: "Pranzo di lavoro", amount: 36 },
  { id: "E-7", date: "20/11/2026", kind: "Pedaggio", merchant: "Autostrada Brescia-Milano", amount: 14.6 },
  { id: "E-8", date: "24/11/2026", kind: "Benzina", merchant: "Distributore, tangenziale", amount: 68.8 },
  { id: "E-9", date: "27/11/2026", kind: "Ristorante", merchant: "Cena con Cliente Meridiana", amount: 96.6 },
];

export interface CollabClaim {
  id: string;
  who: string;
  what: string;
  amount: number;
  date: string;
  paid: boolean;
  tag: TagId;
}

export const COLLAB_CLAIMS: CollabClaim[] = [
  { id: "RC-1", who: "Maria Ricci", what: "Carburante di novembre", amount: 124, date: "01/12/2026", paid: false, tag: "GENIO" },
  { id: "RC-2", who: "Maria Ricci", what: "Materiale didattico", amount: 58.9, date: "02/12/2026", paid: false, tag: "GENIO" },
  { id: "RC-3", who: "Luca Bianchi", what: "Trasferta corso a Bergamo", amount: 86.4, date: "28/11/2026", paid: true, tag: "GENIO" },
];

export const NOTE_HISTORY = [
  { id: "NS-10", month: "ottobre 2026", total: 412.6, settled: "06/11/2026" },
  { id: "NS-09", month: "settembre 2026", total: 538.1, settled: "07/10/2026" },
];

/* ── Totali condivisi tra le schermate ──────────────────────────────── */

const inTags = (tag: TagId, tags: TagId[]) => tags.includes(tag);

/** Costi fissi mensili per categoria, sui perimetri attivi. */
export function fixedCostsMonthly(tags: TagId[]) {
  const admin = inTags(ADMIN_FEE.tag, tags) ? ADMIN_FEE.amount : 0;
  const rent = RENTS.filter((r) => inTags(r.tag, tags)).reduce((s, r) => s + r.amount, 0);
  const subs = SUBSCRIPTIONS.filter((s) => s.active && inTags(s.tag, tags)).reduce((s, x) => s + monthlyOf(x.amount, x.cycle), 0);
  const policies = POLICIES.filter((p) => inTags(p.tag, tags)).reduce((s, p) => s + p.premium / 12, 0);
  const utilities = UTILITIES.filter((u) => inTags(u.tag, tags)).reduce((s, u) => s + (u.amount * u.perYear) / 12, 0);
  return { admin, rent, subs, policies, utilities, total: admin + rent + subs + policies + utilities };
}

/** F24 ancora da versare sui perimetri attivi. */
export function openF24(tags: TagId[], paidIds: Record<string, string> = {}) {
  const open = F24_REGISTER.filter((f) => !f.paidOn && !paidIds[f.id] && inTags(f.tag, tags));
  return { items: open, total: open.reduce((s, f) => s + f.amount, 0) };
}

/** Rimborsi in attesa: nota spese (se Genio è attivo) più richieste dei collaboratori. */
export function reimbursementsPending(tags: TagId[]) {
  const nota = inTags("GENIO", tags) ? NOTA_SPESE_NOVEMBRE.reduce((s, e) => s + e.amount, 0) : 0;
  const claims = COLLAB_CLAIMS.filter((c) => !c.paid && inTags(c.tag, tags)).reduce((s, c) => s + c.amount, 0);
  return { nota, claims, total: nota + claims };
}
