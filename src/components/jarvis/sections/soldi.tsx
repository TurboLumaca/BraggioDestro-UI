"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Banknote, Landmark, Receipt, Repeat, Scale, Undo2 } from "lucide-react";
import { DEADLINES, financeFrameForTags } from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { liveApi } from "@/lib/jarvis/gateways/live-api";
import { fixedCostsMonthly, openF24, reimbursementsPending } from "@/lib/jarvis/sections/soldi";
import { daysUntil, relDays } from "@/lib/jarvis/sections/scenario";
import { Kpi, KpiGrid, NavCard, Page, Panel, Status, TagChip, type SectionProps } from "./ui";

/*
  Soldi: il quadro d'insieme prima delle quattro schermate. Cosa c'è in
  cassa, cosa è già impegnato e cosa va fatto per primo.
*/

export function Soldi({ tags, onNavigate }: SectionProps) {
  const fin = financeFrameForTags(tags);
  const f24 = openF24(tags);
  const fixed = fixedCostsMonthly(tags);
  const reimb = reimbursementsPending(tags);
  const [liveMargine, setLiveMargine] = useState<number | null>(null);
  const [liveSaldo, setLiveSaldo] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void liveApi.getRegia().then((regia) => {
      if (!active || !regia?.consolidated) return;
      if (typeof regia.consolidated.total_real_liquidity_cents === "number") {
        setLiveMargine(Math.round(regia.consolidated.total_real_liquidity_cents / 100));
      }
      if (typeof regia.consolidated.total_cash_cents === "number") {
        setLiveSaldo(Math.round(regia.consolidated.total_cash_cents / 100));
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const dl = (id: string) => DEADLINES.find((d) => d.id === id);
  const nota = dl("DL-1");
  const f24Deadline = dl("DL-2");
  const rent = dl("DL-5");

  /* Da fare, in ordine di urgenza. Ogni voce porta alla schermata dove si agisce. */
  const todo = [
    nota && { id: "nota", title: "Approva la nota spese di novembre", amount: nota.amount, days: nota.daysLeft, tag: "GENIO" as const, target: "rimborsi", critical: true },
    { id: "moto", title: "Rinnova la polizza Moto 1", amount: 180, days: daysUntil("14/12/2026"), tag: "PRIVATO" as const, target: "costi-fissi", critical: false },
    rent && { id: "affitti", title: "Controlla che il conto privato copra gli affitti", amount: 1_850, days: rent.daysLeft, tag: "PRIVATO" as const, target: "liquidita", critical: false },
    f24Deadline && { id: "f24", title: "Programma i versamenti F24 del 16/12", amount: f24.total, days: f24Deadline.daysLeft, tag: tags.includes("GENIO") ? ("GENIO" as const) : ("PIVA" as const), target: "fisco", critical: false },
  ]
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .filter((x) => (x.id === "f24" ? f24.total > 0 : tags.includes(x.tag)))
    .sort((a, b) => a.days - b.days);

  return (
    <Page>
      <KpiGrid>
        <Kpi
          tone="key"
          icon={Landmark}
          label="Margine libero reale"
          value={fmtEUR(tags.length === 4 && liveMargine !== null ? liveMargine : fin.margineLibero)}
          sub={liveMargine !== null ? "Dato live consolidato" : "Saldo meno uscite certe, 30 giorni"}
        />
        <Kpi
          icon={Banknote}
          label="Saldo conti"
          value={fmtEUR(tags.length === 4 && liveSaldo !== null ? liveSaldo : fin.saldo)}
          sub={`Agg. ${fin.aggiornamento}`}
        />
        <Kpi icon={Scale} label="Uscite certe" value={fmtEUR(fin.usciteCerte)} sub="Nei prossimi 30 giorni" />
        <Kpi icon={Receipt} label="F24 da versare" value={fmtEUR(f24.total)} sub={`${f24.items.length} versamenti, scadenza 16/12`} tone="warn" />
      </KpiGrid>

      <Panel title="Da fare adesso" aside={<span>in ordine di scadenza</span>}>
        <ul className="grid grid-cols-1 gap-2">
          {todo.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onNavigate(t.target)}
                className="group flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-[var(--jv-inset)] px-3 py-2.5 text-left outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_7%,var(--jv-inset))] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
              >
                <span className="block min-w-0 flex-1 basis-44 leading-snug">
                  <span className="block text-[12.5px] font-medium text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">{t.title}</span>
                  <span className="jv-label mt-0.5 block">{relDays(t.days)}</span>
                </span>
                <TagChip tags={[t.tag]} />
                <span className="jv-num shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">{fmtEUR(t.amount)}</span>
                {t.critical && <Status tone="warn">Critica</Status>}
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--jv-text-faint)] group-hover:text-[var(--jv-cobalt)]" aria-hidden />
              </button>
            </li>
          ))}
          {todo.length === 0 && (
            <li className="rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
              <span className="jv-label">Niente da fare per i perimetri selezionati</span>
            </li>
          )}
        </ul>
      </Panel>

      <Panel title="Le quattro sezioni">
        <ul className="grid grid-cols-1 gap-2.5 @sm:grid-cols-2">
          <li>
            <NavCard
              icon={Banknote}
              title="Liquidità"
              value={fmtEUR(fin.margineLibero)}
              sub={`di margine su ${fmtEUR(fin.saldo)} di saldo`}
              onClick={() => onNavigate("liquidita")}
            />
          </li>
          <li>
            <NavCard
              icon={Receipt}
              title="Fisco"
              value={fmtEUR(f24.total)}
              sub={`${f24.items.length} F24 da pagare, il più vicino ${relDays(daysUntil("16/12/2026"))}`}
              onClick={() => onNavigate("fisco")}
            />
          </li>
          <li>
            <NavCard
              icon={Repeat}
              title="Costi fissi"
              value={`${fmtEUR(fixed.total)} al mese`}
              sub="Compenso, affitti, abbonamenti, polizze, TARI"
              onClick={() => onNavigate("costi-fissi")}
            />
          </li>
          <li>
            <NavCard
              icon={Undo2}
              title="Rimborsi"
              value={fmtEUR(reimb.total)}
              sub={reimb.nota > 0 ? "Nota spese di novembre e collaboratori" : "Richieste dei collaboratori"}
              badge={reimb.nota > 0 ? <Status tone="warn">Scade {relDays(nota?.daysLeft ?? 2)}</Status> : undefined}
              onClick={() => onNavigate("rimborsi")}
            />
          </li>
        </ul>
      </Panel>
    </Page>
  );
}
