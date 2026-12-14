"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Download, FileCheck2, Percent, Receipt } from "lucide-react";
import { fmtEUR } from "@/lib/jarvis/format";
import { liveApi } from "@/lib/jarvis/gateways/live-api";
import {
  DECEMBER_MARKS,
  F24_REGISTER,
  RITENUTA_RATE,
  RITENUTE,
  f24State,
  type F24State,
} from "@/lib/jarvis/sections/soldi";
import { daysUntil, relDays } from "@/lib/jarvis/sections/scenario";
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
  JARVIS registra e avvisa: non compila né paga gli F24 (RF-1.7.4).
*/

const STATE_META: Record<F24State, { label: string; tone: "warn" | "info" | "muted" | "done" }> = {
  scaduto: { label: "Scaduto", tone: "warn" },
  "in-scadenza": { label: "In scadenza", tone: "warn" },
  "da-pagare": { label: "Da pagare", tone: "info" },
  pagato: { label: "Pagato", tone: "done" },
};

export function Fisco({ tags }: SectionProps) {
  const notify = useNotify();
  const [paid, setPaid] = useState<ReadonlySet<string>>(new Set());
  const [liveF24Count, setLiveF24Count] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void liveApi.getF24List().then((items) => {
      if (!active || !items) return;
      setLiveF24Count(items.length);
      const paidIds = new Set(items.filter((i) => i.paid).map((i) => i.id));
      if (paidIds.size > 0) {
        setPaid((prev) => new Set([...prev, ...paidIds]));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const rows = F24_REGISTER.filter((f) => hasActiveTag([f.tag], tags)).sort(
    (a, b) => Number(!!a.paidOn) - Number(!!b.paidOn) || daysUntil(a.due) - daysUntil(b.due),
  );
  const open = rows.filter((f) => f24State(f, paid.has(f.id)) !== "pagato");
  const openTotal = open.reduce((s, f) => s + f.amount, 0);
  const lastPaid = rows.filter((f) => f.paidOn);
  const lastPaidTotal = lastPaid.reduce((s, f) => s + f.amount, 0);
  const nextDue = open.length ? open.reduce((m, f) => (daysUntil(f.due) < daysUntil(m.due) ? f : m)) : null;

  const withholdingOn = tags.includes("GENIO");
  const baseTotal = RITENUTE.reduce((s, r) => s + r.base, 0);
  const withheldTotal = RITENUTE.reduce((s, r) => s + r.ritenuta, 0);

  const markPaid = (id: string, title: string) => {
    setPaid((p) => new Set(p).add(id));
    void liveApi.payF24(id);
    notify(
      `${title} segnato come pagato`,
      liveF24Count !== null
        ? "Salvato nel registro JARVIS: il versamento resta a tuo carico."
        : "JARVIS lo registra soltanto: il versamento resta a tuo carico.",
    );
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
          label="Ritenute di novembre"
          value={withholdingOn ? fmtEUR(withheldTotal) : "—"}
          sub={withholdingOn ? `${RITENUTE.length} tutor, aliquota 20%` : "Perimetro Genio non selezionato"}
        />
        <Kpi
          icon={FileCheck2}
          label="Pagati a novembre"
          value={fmtEUR(lastPaidTotal)}
          sub={`${lastPaid.length} F24, quietanze caricate`}
        />
      </KpiGrid>

      <Panel
        title="Dicembre"
        aside={
          <>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--jv-amber)]" aria-hidden /> Fisco
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--jv-cobalt-bright)]" aria-hidden /> Altre scadenze
            </span>
          </>
        }
      >
        <MonthStrip />
        <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 @xl:grid-cols-2">
          {DECEMBER_MARKS.map((m) => (
            <li key={m.day} className="flex items-baseline gap-3 text-[12.5px]">
              <span className="jv-num w-[2.6rem] shrink-0 font-semibold text-[var(--jv-ink)]">
                {String(m.day).padStart(2, "0")}/12
              </span>
              <span className="text-[var(--jv-text-dim)]">{m.label}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Registro F24" aside={<span>Promemoria Telegram a 7 e 1 giorno dalla scadenza</span>}>
        <FilteredList
          label="F24"
          items={rows}
          getKey={(f) => f.id}
          empty="Nessun F24 per i perimetri selezionati"
          render={(f) => {
            const st = f24State(f, paid.has(f.id));
            const meta = STATE_META[st];
            const d = daysUntil(f.due);
            const isPaid = st === "pagato";
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <RowText
                  title={
                    <>
                      {f.title} <span className="jv-label font-normal">({f.type})</span>
                    </>
                  }
                  sub={
                    isPaid
                      ? `Periodo ${f.period}, pagato il ${f.paidOn ?? "03/12/2026"}`
                      : `Periodo ${f.period}, scade il ${f.due}, ${relDays(d)}`
                  }
                />
                <TagChip tags={[f.tag]} />
                <span className="jv-num shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">{fmtEUR(f.amount)}</span>
                <Status tone={meta.tone}>{meta.label}</Status>
                {!isPaid && (
                  <Action aria-label={`Segna pagato: ${f.title}`} onClick={() => markPaid(f.id, f.title)}>
                    Segna pagato
                  </Action>
                )}
              </Row>
            );
          }}
        />
      </Panel>

      <Panel
        title="Ritenute d'acconto di novembre"
        aside={<span>Versamento entro il 16/12/2026</span>}
      >
        {withholdingOn ? (
          <>
            <div className="overflow-x-auto rounded-md bg-[var(--jv-inset)] px-3 py-1">
              <table className="w-full min-w-[19rem] text-left text-[12.5px]">
                <caption className="sr-only">Compensi e ritenute dei tutor, novembre 2026</caption>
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
                Il totale coincide con il F24 «Ritenute collaboratori» del 16/12. JARVIS non produce il file telematico della CU.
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

/* Striscia dei 31 giorni: puntini nei giorni con scadenza, linea sull'oggi.
   È decorativa (aria-hidden): la stessa informazione sta nell'elenco sotto. */
function MonthStrip() {
  const pos = (day: number) => `${((day - 1) / 30) * 100}%`;
  return (
    <div className="relative mx-2 h-12" aria-hidden>
      <div className="absolute inset-x-0 top-5 h-px bg-[var(--jv-border-strong)]" />
      {[1, 8, 15, 22, 29].map((d) => (
        <span key={d} className="jv-num absolute top-8 -translate-x-1/2 text-[10px] text-[var(--jv-text-faint)]" style={{ left: pos(d) }}>
          {d}
        </span>
      ))}
      <span className="absolute top-2 h-6 w-px bg-[var(--jv-cobalt)]" style={{ left: pos(3) }} />
      <span className="absolute -top-0.5 -translate-x-1/2 text-[10px] font-semibold text-[var(--jv-cobalt)]" style={{ left: pos(3) }}>
        oggi
      </span>
      {DECEMBER_MARKS.map((m) => (
        <span
          key={m.day}
          className="absolute top-[0.9rem] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[var(--jv-surface)]"
          style={{ left: pos(m.day), background: m.kind === "fisco" ? "var(--jv-amber)" : "var(--jv-cobalt-bright)" }}
        />
      ))}
    </div>
  );
}
