"use client";

import { useEffect, useState } from "react";
import { FileDown, HandCoins, Receipt, Undo2, Users } from "lucide-react";
import { liveApi } from "@/lib/jarvis/gateways/live-api";
import { cn } from "@/lib/utils";
import { fmtEUR } from "@/lib/jarvis/format";
import { COLLAB_CLAIMS, NOTA_SPESE_NOVEMBRE, NOTE_HISTORY } from "@/lib/jarvis/sections/soldi";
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
  hasActiveTag,
  useNotify,
  type SectionProps,
} from "./ui";

/*
  Rimborsi: la nota spese mensile Genio verso il Titolare (solo spese
  anticipate dal Titolare e confermate, RF-1.1.2) e i rimborsi ai collaboratori.
  Nota spese: Da approvare, Da liquidare, Liquidata. Il bonifico lo registra
  l'Owner: JARVIS non muove denaro (RF-1.11.4).
*/

const NOTA_DUE = "05/12/2026";
const STEPS = ["Da approvare", "Da liquidare", "Liquidata"] as const;

export function Rimborsi({ tags }: SectionProps) {
  const notify = useNotify();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [paid, setPaid] = useState<ReadonlySet<string>>(new Set());
  const [liveReportId, setLiveReportId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void liveApi.getExpenseReports().then((reports) => {
      if (!active || !reports || reports.length === 0) return;
      const latest = reports[0];
      setLiveReportId(latest.id);
      const st = (latest.status || "").toLowerCase();
      if (st.includes("liquidat") || st.includes("settled")) setStep(2);
      else if (st.includes("approv")) setStep(1);
    });
    return () => {
      active = false;
    };
  }, []);

  const notaTotal = NOTA_SPESE_NOVEMBRE.reduce((s, e) => s + e.amount, 0);
  const claims = COLLAB_CLAIMS.filter((c) => hasActiveTag([c.tag], tags));
  const pendingClaims = claims.filter((c) => !c.paid && !paid.has(c.id));
  const pendingClaimsTotal = pendingClaims.reduce((s, c) => s + c.amount, 0);
  const genioOn = tags.includes("GENIO");
  const daysLeft = daysUntil(NOTA_DUE);
  const toSettle = (genioOn && step < 2 ? notaTotal : 0) + pendingClaimsTotal;

  if (!genioOn && claims.length === 0) {
    return (
      <Page>
        <Panel title="Rimborsi">
          <p className="jv-label">Le note spese riguardano Genio e il Titolare: attiva il perimetro Genio per vederle.</p>
        </Panel>
      </Page>
    );
  }

  return (
    <Page>
      <KpiGrid>
        <Kpi
          tone="key"
          icon={HandCoins}
          label="Da liquidare"
          value={fmtEUR(toSettle)}
          sub="Nota spese e collaboratori"
        />
        <Kpi
          tone={step === 0 && genioOn ? "warn" : "default"}
          icon={Receipt}
          label="Nota spese novembre"
          value={genioOn ? fmtEUR(notaTotal) : "—"}
          sub={step === 0 ? `Da approvare entro il ${NOTA_DUE}` : step === 1 ? "Approvata, da liquidare" : "Liquidata"}
        />
        <Kpi
          icon={Users}
          label="Collaboratori in attesa"
          value={fmtEUR(pendingClaimsTotal)}
          sub={`${pendingClaims.length} ${pendingClaims.length === 1 ? "richiesta" : "richieste"}`}
        />
        <Kpi
          icon={Undo2}
          label="Ultima nota liquidata"
          value={fmtEUR(NOTE_HISTORY[0].total)}
          sub={`Ottobre, il ${NOTE_HISTORY[0].settled}`}
        />
      </KpiGrid>

      {genioOn && (
        <Panel
          title="Nota spese di novembre"
          aside={<span>Genio verso Titolare, 9 spese confermate</span>}
        >
          <ol className="mb-3 flex flex-wrap gap-1.5" aria-label="Avanzamento della nota spese">
            {STEPS.map((label, i) => (
              <li
                key={label}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium",
                  i === step
                    ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_12%,transparent)] text-[var(--jv-cobalt)]"
                    : i < step
                      ? "bg-[var(--jv-slate)] text-[var(--jv-text-dim)]"
                      : "text-[var(--jv-text-faint)]",
                )}
              >
                <span className="jv-num">{i + 1}</span>
                {label}
              </li>
            ))}
          </ol>

          {step === 0 && (
            <p className="mb-3 max-w-[60ch] text-[12.5px] leading-relaxed text-[var(--jv-text-dim)]">
              Pronta dal 01/12, scade il {NOTA_DUE} ({relDays(daysLeft)}). Dopo quella data le spese passano al rimborso
              di gennaio. Controlla le righe e approva.
            </p>
          )}

          <div className="overflow-x-auto rounded-md bg-[var(--jv-inset)] px-3 py-1">
            <table className="w-full min-w-[18rem] text-left text-[12.5px]">
              <caption className="sr-only">Spese della nota spese di novembre 2026</caption>
              <thead>
                <tr className="jv-label text-left">
                  <th scope="col" className="py-2 pr-3 font-medium">Data</th>
                  <th scope="col" className="px-3 py-2 font-medium">Spesa</th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">Importo</th>
                </tr>
              </thead>
              <tbody>
                {NOTA_SPESE_NOVEMBRE.map((e) => (
                  <tr key={e.id} className="border-t border-[var(--jv-border)] align-top">
                    <td className="jv-num whitespace-nowrap py-1.5 pr-3 text-[var(--jv-text-dim)]">{e.date.slice(0, 5)}</td>
                    <td className="px-3 py-1.5 text-[var(--jv-ink)]">
                      {e.merchant}
                      <span className="jv-label ml-1.5">{e.kind}</span>
                    </td>
                    <td className="jv-num whitespace-nowrap py-1.5 pl-3 text-right text-[var(--jv-ink)]">{fmtEUR(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--jv-border-strong)] font-semibold">
                  <th scope="row" colSpan={2} className="py-2 pr-3 text-[var(--jv-ink)]">Totale, 9 spese</th>
                  <td className="jv-num py-2 pl-3 text-right text-[var(--jv-ink)]">{fmtEUR(notaTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {step === 0 && (
              <Action
                primary
                onClick={() => {
                  setStep(1);
                  notify("Nota spese approvata", `${fmtEUR(notaTotal)} da liquidare. Registra il bonifico quando lo fai.`);
                }}
              >
                Approva la nota spese
              </Action>
            )}
            {step === 1 && (
              <Action
                primary
                onClick={() => {
                  setStep(2);
                  notify("Nota spese liquidata", "Credito e debito si azzerano. Il saldo di cassa cambia con l'estratto conto, non da solo.");
                }}
              >
                Registra il bonifico
              </Action>
            )}
            {step === 2 && <Status tone="done">Liquidata il 03/12/2026</Status>}
            <Action onClick={() => notify("PDF e CSV della nota spese", "Elenco righe e totale, pronti da scaricare.")}>
              <FileDown className="h-3.5 w-3.5" aria-hidden /> PDF e CSV
            </Action>
          </div>
        </Panel>
      )}

      <Panel title="Rimborsi ai collaboratori" aside={<span>Conferma esplicita dell&apos;Owner</span>}>
        <FilteredList
          label="Richieste dei collaboratori"
          items={claims}
          getKey={(c) => c.id}
          empty="Nessuna richiesta per i perimetri selezionati"
          render={(c) => {
            const isPaid = c.paid || paid.has(c.id);
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <RowText title={c.what} sub={`${c.who}, presentata il ${c.date}`} />
                <span className="jv-num shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">{fmtEUR(c.amount)}</span>
                <Status tone={isPaid ? "done" : "info"}>{isPaid ? "Rimborsato" : "In attesa"}</Status>
                {!isPaid && (
                  <Action
                    aria-label={`Segna rimborsato: ${c.what}, ${c.who}`}
                    onClick={() => {
                      setPaid((p) => new Set(p).add(c.id));
                      notify("Rimborso registrato", `${c.who}, ${fmtEUR(c.amount)}.`);
                    }}
                  >
                    Segna rimborsato
                  </Action>
                )}
              </Row>
            );
          }}
        />
        <p className="jv-label mt-3 leading-relaxed">
          Le richieste arrivano da Telegram con la foto dello scontrino e restano in attesa finché non le confermi.
        </p>
      </Panel>

      {genioOn && (
        <Panel title="Note spese liquidate">
          <FilteredList
            label="Storico delle note spese"
            items={NOTE_HISTORY}
            getKey={(n) => n.id}
            empty="Nessuna nota liquidata"
            render={(n) => (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <RowText title={`Nota spese di ${n.month}`} sub={`Liquidata il ${n.settled} con bonifico`} />
                <span className="jv-num shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">{fmtEUR(n.total)}</span>
                <Status tone="done">Liquidata</Status>
              </Row>
            )}
          />
        </Panel>
      )}
    </Page>
  );
}
