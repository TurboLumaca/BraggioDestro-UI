import type { TagId } from "@/lib/jarvis/data";
import { at, dayInMonth, daysUntil, monthName, monthYear, monthly, parseIt, plusDays } from "./scenario";
import { TUTORS } from "./ufficio";

/*
  Soldi · dati fittizi coerenti con data.ts e con la SRS (sezione 3 e 6.3).
  Quadrature:
  · F24 da pagare: 8.240 + 3.150 + 1.380 + 900 = 13.670 €, le stesse voci
    che data.ts conta tra le uscite certe di Genio e P.IVA;
  · ritenute: compensi dei tutor × 20% = 3.150 € (DL-3);
  · nota spese del mese scorso: 9 spese per 486,30 € (DL-1);
  · abbonamenti Genio in rinnovo nei prossimi 30 giorni: 1.860 €.
  Le date seguono la data vera (vedi scenario.ts): gli F24 cadono sempre il
  16, gli affitti il 15, il compenso a fine mese.
*/

/* ── Date ricorrenti dello scenario ─────────────────────────────────── */

/** Prossimo versamento F24 (il 16) e i tre mesi precedenti, già pagati. */
export const F24_DUE = monthly(16);
const F24_PAST = [monthly(16, -1), monthly(16, -2), monthly(16, -3)];

/** Mese a cui si riferiscono ritenute e IVA del prossimo F24: "novembre 2026". */
export const F24_PERIOD = monthYear(F24_DUE, -1);

/** Scadenza per approvare la nota spese, sempre a due giorni da oggi. */
export const NOTA_DUE = at("05/12/2026");
/** Mese della nota spese da approvare: "novembre 2026". */
export const NOTA_PERIOD = monthYear(NOTA_DUE, -1);

const quarterOf = (due: string) => {
  const d = parseIt(due);
  const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return `${Math.floor(p.getMonth() / 3) + 1}° trimestre ${p.getFullYear()}`;
};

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

const [D1, D2, D3] = F24_PAST;

export const F24_REGISTER: F24Item[] = [
  { id: "F24-1", title: "F24 IVA e contributi", type: "IVA", entity: "Genio", tag: "GENIO", period: F24_PERIOD, amount: 8_240, due: F24_DUE },
  { id: "F24-2", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: F24_PERIOD, amount: 3_150, due: F24_DUE },
  { id: "F24-3", title: "Contributi INPS", type: "Contributi", entity: "P.IVA", tag: "PIVA", period: quarterOf(F24_DUE), amount: 1_380, due: F24_DUE },
  { id: "F24-4", title: "F24 attività individuale", type: "Imposte", entity: "P.IVA", tag: "PIVA", period: F24_PERIOD, amount: 900, due: F24_DUE },
  { id: "F24-5", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: monthYear(D1, -1), amount: 5_960, due: D1, paidOn: plusDays(D1, -2) },
  { id: "F24-6", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: monthYear(D1, -1), amount: 2_870, due: D1, paidOn: plusDays(D1, -2) },
  { id: "F24-7", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: monthYear(D2, -1), amount: 5_410, due: D2, paidOn: plusDays(D2, -1) },
  { id: "F24-8", title: "Ritenute collaboratori", type: "Ritenute", entity: "Genio", tag: "GENIO", period: monthYear(D2, -1), amount: 2_650, due: D2, paidOn: plusDays(D2, -1) },
  { id: "F24-9", title: "F24 IVA", type: "IVA", entity: "Genio", tag: "GENIO", period: monthYear(D3, -1), amount: 4_120, due: D3, paidOn: plusDays(D3, -1) },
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

/** Ritenuta d'acconto del mese scorso per tutor attivo (RF-1.7.5): aliquota 20%. */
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

/** Scadenze di un mese (0-11), ricavate dai dati: F24, affitti, TARI, nota spese, compenso. */
export function marksForMonth(year: number, month: number): CalendarMark[] {
  const inMonth = (d: string) => {
    const x = parseIt(d);
    return x.getFullYear() === year && x.getMonth() === month;
  };
  const byDay = new Map<number, CalendarMark>();
  const add = (day: number, label: string, kind: CalendarMark["kind"]) => {
    const cur = byDay.get(day);
    if (!cur) byDay.set(day, { day, label, kind });
    else byDay.set(day, { day, label: `${cur.label}; ${label}`, kind: kind === "fisco" ? "fisco" : cur.kind });
  };
  const ref = `01/${String(month + 1).padStart(2, "0")}/${year}`;

  if (inMonth(NOTA_DUE)) add(parseIt(NOTA_DUE).getDate(), `Nota spese ${monthName(NOTA_DUE, -1)} da approvare`, "altro");
  add(15, `Affitti: ${RENTS.map((r) => r.name).join(", ")}`, "altro");
  const f24ByDay = new Map<number, string[]>();
  for (const f of F24_REGISTER.filter((x) => inMonth(x.due))) {
    const day = parseIt(f.due).getDate();
    f24ByDay.set(day, [...(f24ByDay.get(day) ?? []), f.title]);
  }
  for (const [day, titles] of f24ByDay) add(day, [...new Set(titles)].join(", "), "fisco");
  for (const u of UTILITIES.filter((x) => x.name.startsWith("TARI") && inMonth(x.next))) {
    add(parseIt(u.next).getDate(), `${u.name}, ${u.installment.toLowerCase()}`, "fisco");
  }
  add(parseIt(dayInMonth(ref, 0, 31)).getDate(), "Compenso amministratore", "altro");
  return [...byDay.values()].sort((a, b) => a.day - b.day);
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
  { id: "R-1", name: "Ufficio", amount: 1_100, next: monthly(15), contractEnd: "30/06/2031", revaluation: "ISTAT 75% da 01/09", tag: "PRIVATO" },
  { id: "R-2", name: "Vicolo Gioia", amount: 600, next: monthly(15), contractEnd: "31/03/2029", revaluation: "ISTAT 75% da 01/04", tag: "PRIVATO" },
  { id: "R-3", name: "Garage", amount: 150, next: monthly(15), contractEnd: "31/12/2027", revaluation: "nessuna", tag: "PRIVATO" },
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

const firstAlert = (expires: string) => `Primo avviso il ${plusDays(expires, -30)}`;

export const POLICIES: Policy[] = [
  { id: "P-1", name: "Moto 1", premium: 180, period: "annuale", expires: at("14/12/2026"), alerts: "Avvisi 30 e 15 giorni inviati", tag: "PRIVATO" },
  { id: "P-2", name: "Moto 2", premium: 220, period: "annuale", expires: at("02/01/2027"), alerts: "Avviso 30 giorni inviato oggi alle 08:00", tag: "PRIVATO" },
  { id: "P-3", name: "Auto", premium: 610, period: "annuale", expires: at("18/05/2027"), alerts: firstAlert(at("18/05/2027")), tag: "PRIVATO" },
  { id: "P-4", name: "Casa", premium: 340, period: "annuale", expires: at("09/09/2027"), alerts: firstAlert(at("09/09/2027")), tag: "PRIVATO" },
  { id: "P-5", name: "Personale", premium: 420, period: "annuale", expires: at("30/03/2027"), alerts: firstAlert(at("30/03/2027")), tag: "PRIVATO" },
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
  { id: "A-1", name: "Catalogo video LBC", entity: "LBC", tag: "LBC", amount: 800, cycle: "mensile", renewal: monthly(5), active: true },
  { id: "A-2", name: "Zoom Pro", entity: "Genio", tag: "GENIO", amount: 36, cycle: "mensile", renewal: monthly(8), active: true },
  { id: "A-3", name: "Microsoft 365", entity: "Genio", tag: "GENIO", amount: 62.5, cycle: "mensile", renewal: monthly(12), active: true },
  { id: "A-4", name: "Adobe Creative Cloud", entity: "Genio", tag: "GENIO", amount: 62, cycle: "mensile", renewal: monthly(20), active: true },
  { id: "A-5", name: "Fatturazione elettronica", entity: "Genio", tag: "GENIO", amount: 57.6, cycle: "mensile", renewal: monthly(28), active: true },
  { id: "A-6", name: "Backup cloud del NAS", entity: "Genio", tag: "GENIO", amount: 201.9, cycle: "annuale", renewal: at("19/12/2026"), active: true },
  { id: "A-7", name: "Piattaforma corsi online", entity: "Genio", tag: "GENIO", amount: 1_440, cycle: "annuale", renewal: at("22/12/2026"), active: true },
  { id: "A-8", name: "Canva Pro", entity: "Genio", tag: "GENIO", amount: 11.99, cycle: "mensile", renewal: `disdetto, attivo fino al ${monthly(31)}`, active: false },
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
  { id: "U-1", name: "TARI abitazione", tag: "PRIVATO", amount: 212.4, perYear: 2, next: monthly(20), installment: "Rata 2 di 2", note: "Rata 1 pagata" },
  { id: "U-2", name: "TARI Ufficio", tag: "PRIVATO", amount: 168, perYear: 2, next: monthly(31, 1), installment: "Rata 2 di 2", note: "Rata 1 pagata" },
  { id: "U-3", name: "Luce e acqua del garage", tag: "PRIVATO", amount: 50, perYear: 6, next: monthly(28), installment: "Bimestrale" },
];

/** Costo mensile equivalente: mensili + annuali ÷ 12 (RF-1.6.2). */
export const monthlyOf = (amount: number, cycle: "mensile" | "annuale") => (cycle === "mensile" ? amount : amount / 12);

/** Compenso amministratore del mese, da saldare entro fine mese. */
export const ADMIN_FEE = { amount: 4_200, state: "Maturato", due: monthly(31), month: monthName(monthly(31)), tag: "GENIO" as TagId };

/* ── Rimborsi (RF-1.1, 1.11.3) ──────────────────────────────────────── */

export interface Expense {
  id: string;
  date: string;
  kind: "Ristorante" | "Pedaggio" | "Benzina" | "Albergo" | "Altro";
  merchant: string;
  amount: number;
}

/** Spese anticipate dal Titolare nel mese della nota, già confermate: 9 righe, 486,30 €. */
const notaDay = (day: number) => dayInMonth(NOTA_DUE, -1, day);

export const NOTA_SPESE: Expense[] = [
  { id: "E-1", date: notaDay(3), kind: "Ristorante", merchant: "Pranzo con cliente LBC", amount: 48.5 },
  { id: "E-2", date: notaDay(6), kind: "Pedaggio", merchant: "Autostrada Brescia-Milano", amount: 14.6 },
  { id: "E-3", date: notaDay(8), kind: "Benzina", merchant: "Distributore, via Emilia", amount: 71.3 },
  { id: "E-4", date: notaDay(12), kind: "Albergo", merchant: "Notte a Milano, consultazione LBC", amount: 112 },
  { id: "E-5", date: notaDay(14), kind: "Altro", merchant: "Stampe e cancelleria", amount: 23.9 },
  { id: "E-6", date: notaDay(17), kind: "Ristorante", merchant: "Pranzo di lavoro", amount: 36 },
  { id: "E-7", date: notaDay(20), kind: "Pedaggio", merchant: "Autostrada Brescia-Milano", amount: 14.6 },
  { id: "E-8", date: notaDay(24), kind: "Benzina", merchant: "Distributore, tangenziale", amount: 68.8 },
  { id: "E-9", date: notaDay(27), kind: "Ristorante", merchant: "Cena con Cliente Meridiana", amount: 96.6 },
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
  { id: "RC-1", who: "Maria Ricci", what: `Carburante di ${monthName(NOTA_DUE, -1)}`, amount: 124, date: at("01/12/2026"), paid: false, tag: "GENIO" },
  { id: "RC-2", who: "Maria Ricci", what: "Materiale didattico", amount: 58.9, date: at("02/12/2026"), paid: false, tag: "GENIO" },
  { id: "RC-3", who: "Luca Bianchi", what: "Trasferta corso a Bergamo", amount: 86.4, date: at("28/11/2026"), paid: true, tag: "GENIO" },
];

export const NOTE_HISTORY = [
  { id: "NS-10", month: monthYear(NOTA_DUE, -2), total: 412.6, settled: dayInMonth(NOTA_DUE, -1, 6) },
  { id: "NS-09", month: monthYear(NOTA_DUE, -3), total: 538.1, settled: dayInMonth(NOTA_DUE, -2, 7) },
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

/** Rimborsi in attesa: nota spese non ancora liquidata (se Genio è attivo) più richieste dei collaboratori. */
export function reimbursementsPending(tags: TagId[], notaStep = 0, paidClaims: ReadonlySet<string> = new Set()) {
  const nota = inTags("GENIO", tags) && notaStep < 2 ? NOTA_SPESE.reduce((s, e) => s + e.amount, 0) : 0;
  const claims = COLLAB_CLAIMS.filter((c) => !c.paid && !paidClaims.has(c.id) && inTags(c.tag, tags)).reduce((s, c) => s + c.amount, 0);
  return { nota, claims, total: nota + claims };
}
