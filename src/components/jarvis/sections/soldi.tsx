"use client";

import { ArrowRight, Banknote, Landmark, Receipt, Repeat, Scale, Undo2 } from "lucide-react";
import { DEADLINES, financeFrameForTags } from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { F24_DUE, NOTA_PERIOD, POLICIES, RENTS, fixedCostsMonthly, openF24, reimbursementsPending } from "@/lib/jarvis/sections/soldi";
import { useSectionActions } from "@/lib/jarvis/sections/actions-store";
import { daysUntil, relDays, shortDay } from "@/lib/jarvis/sections/scenario";
import { Kpi, KpiGrid, NavCard, Page, Panel, Status, TagChip, type SectionProps } from "./ui";

/*
  Soldi: il quadro d'insieme prima delle quattro schermate. Cosa c'è in
  cassa, cosa è già impegnato e cosa va fatto per primo.
*/

export function Soldi({ tags, onNavigate }: SectionProps) {
  const paidF24 = useSectionActions((s) => s.paidF24);
  const notaStep = useSectionActions((s) => s.notaStep);
  const paidClaims = useSectionActions((s) => s.paidClaims);
  const renewed = useSectionActions((s) => s.renewedPolicies);
  const fin = financeFrameForTags(tags, paidF24);
  const f24 = openF24(tags, paidF24);
  const fixed = fixedCostsMonthly(tags);
  const reimb = reimbursementsPending(tags, notaStep, paidClaims);
  const dl = (id: string) => DEADLINES.find((d) => d.id === id);
  const nota = dl("DL-1");
  const f24Deadline = dl("DL-2");
  const rent = dl("DL-5");
  const notaMonth = NOTA_PERIOD.split(" ")[0];
  /* La polizza in scadenza più vicina e gli affitti del mese, dai dati di Costi fissi. */
  const policy = POLICIES.filter((p) => !renewed.has(p.id)).sort((a, b) => daysUntil(a.expires) - daysUntil(b.expires)).find((p) => daysUntil(p.expires) >= 0);
  const rentTotal = RENTS.reduce((s, r) => s + r.amount, 0);

  /* Da fare, in ordine di urgenza. Ogni voce porta alla schermata dove si agisce. */
  const todo = [
    notaStep === 0 && nota ? { id: "nota", title: `Approva la nota spese di ${notaMonth}`, amount: nota.amount, days: nota.daysLeft, tag: "GENIO" as const, target: "rimborsi", critical: true } : undefined,
    policy && { id: "polizza", title: `Rinnova la polizza ${policy.name}`, amount: policy.premium, days: daysUntil(policy.expires), tag: policy.tag, target: "costi-fissi", critical: false },
    rent && { id: "affitti", title: "Controlla che il conto privato copra gli affitti", amount: rentTotal, days: rent.daysLeft, tag: "PRIVATO" as const, target: "liquidita", critical: false },
    f24Deadline && { id: "f24", title: `Programma i versamenti F24 del ${shortDay(F24_DUE)}`, amount: f24.total, days: f24Deadline.daysLeft, tag: tags.includes("GENIO") ? ("GENIO" as const) : ("PIVA" as const), target: "fisco", critical: false },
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
          value={fmtEUR(fin.margineLibero)}
          sub="Saldo meno uscite certe, 30 giorni"
        />
        <Kpi icon={Banknote} label="Saldo conti" value={fmtEUR(fin.saldo)} sub={`Agg. ${fin.aggiornamento}`} />
        <Kpi icon={Scale} label="Uscite certe" value={fmtEUR(fin.usciteCerte)} sub="Nei prossimi 30 giorni" />
        <Kpi icon={Receipt} label="F24 da versare" value={fmtEUR(f24.total)} sub={`${f24.items.length} versamenti, scadenza ${shortDay(F24_DUE)}`} tone="warn" />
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
                  <span className="block text-[14.5px] font-medium text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">{t.title}</span>
                  <span className="jv-label mt-0.5 block">{relDays(t.days)}</span>
                </span>
                <TagChip tags={[t.tag]} />
                <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(t.amount)}</span>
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
              sub={`${f24.items.length} F24 da pagare, il più vicino ${relDays(daysUntil(F24_DUE))}`}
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
              sub={reimb.nota > 0 ? `Nota spese di ${notaMonth} e collaboratori` : "Richieste dei collaboratori"}
              badge={reimb.nota > 0 ? <Status tone="warn">Scade {relDays(nota?.daysLeft ?? 2)}</Status> : undefined}
              onClick={() => onNavigate("rimborsi")}
            />
          </li>
        </ul>
      </Panel>
    </Page>
  );
}
