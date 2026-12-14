"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CalendarClock, Download, FileCheck2, Percent, Receipt, Undo2 } from "lucide-react";
import { fmtEUR } from "@/lib/jarvis/format";
import { cn } from "@/lib/utils";
import {
  F24_PERIOD,
  F24_REGISTER,
  marksForMonth,
  type CalendarMark,
  RITENUTA_RATE,
  RITENUTE,
  f24State,
  type F24Item,
} from "@/lib/jarvis/sections/soldi";
import { useSectionActions } from "@/lib/jarvis/sections/actions-store";
import { MONTH_NAMES, TODAY, TODAY_IT, daysUntil, parseIt, relDays, shortDay } from "@/lib/jarvis/sections/scenario";
import {
  Action,
  FilteredList,
  Kpi,
  KpiGrid,
  Page,
  Panel,
  Row,
  RowText,
  Status,
  TagChip,
  hasActiveTag,
  useNotify,
  type SectionProps,
} from "./ui";

/*
  Fisco: registro F24 con gli stati della SRS 6.3 (scaduto, in scadenza entro
  7 giorni, da pagare, pagato) e le ritenute d'acconto dei collaboratori.
  Braggio Destro registra e avvisa: non compila né paga gli F24 (RF-1.7.4).
*/

const STATE_META = {
  scaduto: { label: "Scaduto", tone: "warn" },
  "in-scadenza": { label: "In scadenza", tone: "warn" },
  "da-pagare": { label: "Da pagare", tone: "info" },
  pagato: { label: "Pagato", tone: "done" },
} as const;

/* Mesi sfogliabili: i tre precedenti, quello in corso e i tre successivi. */
const CURRENT = 3;
const MONTHS = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() + i - CURRENT, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
});
/* Le ritenute e il loro versamento: il F24 «Ritenute collaboratori» ancora aperto. */
const WITHHOLDING_F24 = F24_REGISTER.find((f) => f.type === "Ritenute" && !f.paidOn);
const WITHHOLDING_MONTH = F24_PERIOD.split(" ")[0];

const monthKey = (date: string) => date.slice(3); // MM/AAAA
const keyOf = (year: number, month: number) => `${String(month + 1).padStart(2, "0")}/${year}`;
const monthLabel = (key: string) => `${MONTH_NAMES[Number(key.slice(0, 2)) - 1]} ${key.slice(3)}`;

export function Fisco({ tags }: SectionProps) {
  const notify = useNotify();
  const paid = useSectionActions((s) => s.paidF24);
  const pay = useSectionActions((s) => s.payF24);
  const undo = useSectionActions((s) => s.undoF24);
  const [index, setIndex] = useState(CURRENT);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { year, month } = MONTHS[index];
  const selected = keyOf(year, month);
  const marks = marksForMonth(year, month);

  const paidDate = (f: F24Item) => f.paidOn ?? paid[f.id];
  const rows = F24_REGISTER.filter((f) => hasActiveTag([f.tag], tags));
  const open = rows.filter((f) => !paidDate(f)).sort((a, b) => daysUntil(a.due) - daysUntil(b.due));
  const openTotal = open.reduce((s, f) => s + f.amount, 0);
  const history = rows
    .filter((f) => paidDate(f))
    .sort((a, b) => parseIt(paidDate(b)!).getTime() - parseIt(paidDate(a)!).getTime());
  const historyMonths = [...new Set(history.map((f) => monthKey(paidDate(f)!)))];
  const paidInMonth = history.filter((f) => monthKey(paidDate(f)!) === selected);
  const nextDue = open[0] ?? null;

  const withholdingOn = tags.includes("GENIO");
  const baseTotal = RITENUTE.reduce((s, r) => s + r.base, 0);
  const withheldTotal = RITENUTE.reduce((s, r) => s + r.ritenuta, 0);

  const markPaid = (id: string, title: string) => {
    pay(id, TODAY_IT);
    notify(`${title} segnato come pagato`, "Braggio Destro lo registra soltanto: il versamento resta a tuo carico.");
  };

  return (
    <Page>
      <KpiGrid>
        <Kpi
          tone={open.length ? "warn" : "default"}
          icon={Receipt}
          label="Da versare"
          value={<span>{fmtEUR(openTotal)}</span>}
          sub={`${open.length} F24 ancora aperti`}
        />
        <Kpi
          icon={CalendarClock}
          label="Prossima scadenza"
          value={nextDue ? nextDue.due.slice(0, 5) : "Nessuna"}
          sub={nextDue ? relDays(daysUntil(nextDue.due)) : "Tutto versato"}
        />
        <Kpi
          icon={Percent}
          label={`Ritenute di ${WITHHOLDING_MONTH}`}
          value={withholdingOn ? fmtEUR(withheldTotal) : "—"}
          sub={withholdingOn ? `${RITENUTE.length} tutor, aliquota 20%` : "Perimetro Genio non selezionato"}
        />
        <Kpi
          icon={FileCheck2}
          label={`Pagati a ${MONTH_NAMES[month]}`}
          value={fmtEUR(paidInMonth.reduce((s, f) => s + f.amount, 0))}
          sub={`${paidInMonth.length} F24 versati nel mese`}
        />
      </KpiGrid>

      <MonthPicker index={index} onChange={setIndex} />

      <section aria-label={`Calendario di ${MONTH_NAMES[month]}`} className="jv-section flex min-w-0 flex-col border-t border-[var(--jv-border)] pt-5">
        <div className="jv-label mb-1 flex flex-wrap justify-end gap-x-3 gap-y-0.5">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--jv-amber)]" aria-hidden /> Fisco
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--jv-cobalt-bright)]" aria-hidden /> Altre scadenze
          </span>
        </div>
        <MonthStrip year={year} month={month} marks={marks} />
        <ul className="mt-3 flex flex-col gap-3">
          {marks.map((m) => {
            const dd = String(m.day).padStart(2, "0");
            const dueHere = rows.filter((f) => f.due.slice(0, 2) === dd && monthKey(f.due) === selected);
            return (
              <li key={m.day} className="flex flex-col gap-1.5 text-[14.5px]">
                <span className="flex items-baseline gap-3">
                  <span className="jv-num w-[2.6rem] shrink-0 font-semibold text-[var(--jv-ink)]">
                    {dd}/{selected.slice(0, 2)}
                  </span>
                  <span className="text-[var(--jv-text-dim)]">{m.label}</span>
                </span>
                {dueHere.length > 0 && (
                <ul className="flex flex-col gap-1.5 pl-[3.1rem]">
                {dueHere.map((f) => {
                  const d = paidDate(f);
                  return (
                    <li key={f.id} className="jv-row flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-md bg-[var(--jv-inset)] px-3 py-2 text-[13.5px] text-[var(--jv-ink)]">
                      <span className="min-w-0 font-medium">{f.title} <span className="jv-label font-normal">· {fmtEUR(f.amount)}</span></span>
                      <span className="flex flex-wrap items-center gap-2">
                        <TagChip tags={[f.tag]} />
                      {d ? (
                        <Status tone="done">Pagato {f.paidOn ? "" : `il ${d}`}</Status>
                      ) : (
                        <Status tone={STATE_META[f24State(f)].tone}>{STATE_META[f24State(f)].label}</Status>
                      )}
                      {!d && (
                        <Action aria-label={`Segna pagato: ${f.title}`} onClick={() => markPaid(f.id, f.title)}>
                          Segna pagato
                        </Action>
                      )}
                      {d && paid[f.id] && (
                        <Action aria-label={`Annulla pagamento: ${f.title}`} onClick={() => undo(f.id)}>
                          <Undo2 className="h-3.5 w-3.5" aria-hidden /> Annulla
                        </Action>
                      )}
                      </span>
                    </li>
                  );
                })}
                </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="storico-pagamenti" className="jv-section flex min-w-0 flex-col border-t border-[var(--jv-border)] pt-5">
        <button
          id="storico-pagamenti"
          type="button"
          aria-expanded={historyOpen}
          aria-controls="storico-pagamenti-body"
          onClick={() => setHistoryOpen((v) => !v)}
          className="mb-3 flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
        >
          <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-[var(--jv-ink)]">
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", historyOpen ? "rotate-0" : "-rotate-90")} aria-hidden />
            Storico pagamenti
          </span>
          <span className="jv-label">{history.length} F24, dal più recente</span>
        </button>
        {historyOpen && (
          <div id="storico-pagamenti-body" className="flex flex-col gap-3">
        {history.length === 0 && <p className="jv-label">Nessun pagamento per i perimetri selezionati.</p>}
            <div className="flex flex-col gap-3">
              {historyMonths.map((key) => (
                <div key={key}>
                  <h3 className="jv-label mb-1.5 first-letter:uppercase">{monthLabel(key)}</h3>
                  <FilteredList
                    label={`F24 pagati a ${monthLabel(key)}`}
                    items={history.filter((f) => monthKey(paidDate(f)!) === key)}
                    getKey={(f) => f.id}
                    empty="Nessun pagamento"
                    render={(f) => (
                      <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <RowText title={<F24Title f={f} />} sub={`Periodo ${f.period}, pagato il ${paidDate(f)}`} />
                        <TagChip tags={[f.tag]} />
                        <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(f.amount)}</span>
                        <Status tone="done">Pagato</Status>
                        {paid[f.id] && (
                          <Action aria-label={`Annulla pagamento: ${f.title}`} onClick={() => undo(f.id)}>
                            <Undo2 className="h-3.5 w-3.5" aria-hidden /> Annulla
                          </Action>
                        )}
                      </Row>
                    )}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <Panel
        className="border-t border-[var(--jv-border)] pt-5"
        title={`Ritenute d'acconto di ${WITHHOLDING_MONTH}`}
        aside={WITHHOLDING_F24 && <span>Versamento entro il {WITHHOLDING_F24.due}</span>}
      >
        {withholdingOn ? (
          <>
            <div className="overflow-x-auto rounded-md bg-[var(--jv-inset)] px-3 py-1">
              <table className="w-full min-w-[19rem] text-left text-[14.5px]">
                <caption className="sr-only">Compensi e ritenute dei tutor, {F24_PERIOD}</caption>
                <thead>
                  <tr className="jv-label text-left">
                    <th scope="col" className="py-2 pr-3 font-medium">Tutor</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Compenso lordo</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">Ritenuta {Math.round(RITENUTA_RATE * 100)}%</th>
                  </tr>
                </thead>
                <tbody>
                  {RITENUTE.map((r) => (
                    <tr key={r.id} className="border-t border-[var(--jv-border)]">
                      <th scope="row" className="py-1.5 pr-3 font-normal text-[var(--jv-ink)]">{r.name}</th>
                      <td className="jv-num px-3 py-1.5 text-right text-[var(--jv-text-dim)]">{fmtEUR(r.base)}</td>
                      <td className="jv-num py-1.5 pl-3 text-right text-[var(--jv-ink)]">{fmtEUR(r.ritenuta)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[var(--jv-border-strong)] font-semibold">
                    <th scope="row" className="py-2 pr-3 text-[var(--jv-ink)]">Totale</th>
                    <td className="jv-num px-3 py-2 text-right text-[var(--jv-ink)]">{fmtEUR(baseTotal)}</td>
                    <td className="jv-num py-2 pl-3 text-right text-[var(--jv-ink)]">{fmtEUR(withheldTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Action onClick={() => notify("Riepilogo ritenute esportato", "Compensi e ritenute per collaboratore, base della Certificazione Unica. File CSV pronto.")}>
                <Download className="h-3.5 w-3.5" aria-hidden /> Esporta riepilogo CSV
              </Action>
              <p className="jv-label max-w-[46ch] leading-relaxed">
                Il totale coincide con il F24 «Ritenute collaboratori»{WITHHOLDING_F24 ? ` del ${shortDay(WITHHOLDING_F24.due)}` : ""}. Braggio Destro non produce il file telematico della CU.
              </p>
            </div>
          </>
        ) : (
          <p className="jv-label">Le ritenute riguardano Genio: attiva il perimetro per vederle.</p>
        )}
      </Panel>
    </Page>
  );
}

function F24Title({ f }: { f: F24Item }) {
  return (
    <>
      {f.title} <span className="jv-label font-normal">({f.type})</span>
    </>
  );
}

/* Tutti i mesi in una griglia: un clic per cambiare, nessuno scorrimento. */
function MonthPicker({ index, onChange }: { index: number; onChange: (i: number) => void }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="jv-label">Scegli il mese</p>
    <nav aria-label="Mese" className="grid grid-cols-4 gap-2 @xl:grid-cols-7">
      {MONTHS.map((m, i) => (
        <button
          key={keyOf(m.year, m.month)}
          type="button"
          aria-current={i === index ? "true" : undefined}
          onClick={() => onChange(i)}
          className={cn(
            "flex min-h-10 flex-col items-center justify-center rounded-lg px-2 py-2 text-center text-[15px] capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
            i === index
              ? "bg-[var(--jv-cobalt)] font-semibold text-[var(--jv-on-accent)]"
              : "bg-[var(--jv-inset)] text-[var(--jv-ink)] hover:text-[var(--jv-cobalt)]",
          )}
        >
          <span>{MONTH_NAMES[m.month]}</span>
          <span className="jv-num text-[12px] opacity-80">{m.year}</span>
        </button>
      ))}
    </nav>
    </div>
  );
}

/* Striscia dei giorni del mese: puntini nei giorni con scadenza, linea sull'oggi.
   È decorativa (aria-hidden): la stessa informazione sta nell'elenco sotto. */
function MonthStrip({ year, month, marks }: { year: number; month: number; marks: CalendarMark[] }) {
  const days = new Date(year, month + 1, 0).getDate();
  const pos = (day: number) => `${((day - 1) / (days - 1)) * 100}%`;
  const today = year === TODAY.getFullYear() && month === TODAY.getMonth() ? TODAY.getDate() : null;
  return (
    <div className="relative mx-2 h-12" aria-hidden>
      <div className="absolute inset-x-0 top-5 h-px bg-[var(--jv-border-strong)]" />
      {[1, 8, 15, 22, days].map((d) => (
        <span key={d} className="jv-num absolute top-8 -translate-x-1/2 text-[12px] text-[var(--jv-text-faint)]" style={{ left: pos(d) }}>
          {d}
        </span>
      ))}
      {today && (
        <>
          <span className="absolute top-2 h-6 w-px bg-[var(--jv-cobalt)]" style={{ left: pos(today) }} />
          <span className="absolute -top-0.5 -translate-x-1/2 text-[12px] font-semibold text-[var(--jv-cobalt)]" style={{ left: pos(today) }}>
            oggi
          </span>
        </>
      )}
      {marks.map((m) => (
        <span
          key={m.day}
          className="absolute top-[0.65rem] h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-[var(--jv-surface)]"
          style={{ left: pos(m.day), background: m.kind === "fisco" ? "var(--jv-amber)" : "var(--jv-cobalt-bright)" }}
        />
      ))}
    </div>
  );
}
