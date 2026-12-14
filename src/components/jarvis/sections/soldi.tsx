"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Landmark, Receipt } from "lucide-react";
import {
  DEADLINES,
  PERIMETER_TAGS,
  financeFrameForTags,
} from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { liveApi } from "@/lib/jarvis/gateways/live-api";
import { useSectionActions } from "@/lib/jarvis/sections/actions-store";
import { F24_DUE, NOTA_PERIOD, POLICIES, RENTS, openF24 } from "@/lib/jarvis/sections/soldi";
import { daysUntil, relDays, shortDay } from "@/lib/jarvis/sections/scenario";
import { cn } from "@/lib/utils";
import { Page, Panel, Status, TagChip, type SectionProps } from "./ui";

const SUB_TABS = [
  { id: "soldi", label: "Panoramica" },
  { id: "liquidita", label: "Liquidità" },
  { id: "costi-fissi", label: "Costi fissi" },
  { id: "fisco", label: "Fisco" },
  { id: "rimborsi", label: "Rimborsi" },
] as const;

/*
  Soldi (Design 2A · Hero Liquidità + Formula Visiva + Barra Perimetri):
  integrato con useSectionActions (F24 versati, nota spese approvata, polizze
  rinnovate aggiornano subito Hero, formula e coda) e con liveApi.getRegia().
*/
export function Soldi({ tags, onNavigate }: SectionProps) {
  const paidF24 = useSectionActions((s) => s.paidF24);
  const notaStep = useSectionActions((s) => s.notaStep);
  const renewedPolicies = useSectionActions((s) => s.renewedPolicies);

  const fin = financeFrameForTags(tags, paidF24);
  const f24 = openF24(tags, paidF24);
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

  const hasLocalF24 = Object.keys(paidF24).length > 0;
  const margine = tags.length === 4 && !hasLocalF24 && liveMargine !== null ? liveMargine : fin.margineLibero;
  const saldo = tags.length === 4 && !hasLocalF24 && liveSaldo !== null ? liveSaldo : fin.saldo;

  const activePerimeters = PERIMETER_TAGS.filter((p) => tags.includes(p.id)).map((p) => {
    const frame = financeFrameForTags([p.id], paidF24);
    return {
      ...p,
      saldo: frame.saldo,
      margine: frame.margineLibero,
    };
  });
  const totalPerimetersSaldo = activePerimeters.reduce((acc, p) => acc + p.saldo, 0);

  const dl = (id: string) => DEADLINES.find((d) => d.id === id);
  const nota = dl("DL-1");
  const f24Deadline = dl("DL-2");
  const rent = dl("DL-5");
  const notaMonth = NOTA_PERIOD.split(" ")[0];
  /* La polizza in scadenza più vicina e gli affitti del mese, dai dati di Costi fissi. */
  const policy = POLICIES.filter((p) => !renewedPolicies.has(p.id))
    .sort((a, b) => daysUntil(a.expires) - daysUntil(b.expires))
    .find((p) => daysUntil(p.expires) >= 0);
  const rentTotal = RENTS.reduce((sum, r) => sum + r.amount, 0);

  const todo = [
    nota && notaStep < 2 && {
      id: "nota",
      title: notaStep === 0 ? `Approva la nota spese di ${notaMonth}` : `Liquida la nota spese di ${notaMonth}`,
      amount: nota.amount,
      days: nota.daysLeft,
      tag: "GENIO" as const,
      target: "rimborsi",
      critical: notaStep === 0,
    },
    policy && {
      id: "polizza",
      title: `Rinnova la polizza ${policy.name}`,
      amount: policy.premium,
      days: daysUntil(policy.expires),
      tag: policy.tag,
      target: "costi-fissi",
      critical: false,
    },
    rent && {
      id: "affitti",
      title: "Controlla che il conto privato copra gli affitti",
      amount: rentTotal,
      days: rent.daysLeft,
      tag: "PRIVATO" as const,
      target: "liquidita",
      critical: false,
    },
    f24Deadline && {
      id: "f24",
      title: `Programma i versamenti F24 del ${shortDay(F24_DUE)}`,
      amount: f24.total,
      days: f24Deadline.daysLeft,
      tag: tags.includes("GENIO") ? ("GENIO" as const) : ("PIVA" as const),
      target: "fisco",
      critical: false,
    },
  ]
    .filter((x): x is Exclude<typeof x, false | undefined> => Boolean(x))
    .filter((x) => (x.id === "f24" ? f24.total > 0 : tags.includes(x.tag)))
    .sort((a, b) => a.days - b.days);

  return (
    <Page>
      {/* Barra tab persistenti per le 4 sottosezioni di Soldi */}
      <nav
        aria-label="Sottosezioni di Soldi"
        className="neu-inset flex flex-wrap items-center gap-1 rounded-xl bg-[var(--jv-inset)] p-1"
      >
        {SUB_TABS.map((t) => {
          const isCurrent = t.id === "soldi";
          return (
            <button
              key={t.id}
              type="button"
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => !isCurrent && onNavigate(t.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[12px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                isCurrent
                  ? "neu-raised bg-[var(--jv-surface)] text-[var(--jv-cobalt)]"
                  : "text-[var(--jv-text-dim)] hover:text-[var(--jv-ink)]",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Hero Liquidità + Formula Visiva + Ripartizione per Perimetro */}
      <section
        aria-label="Quadro liquidità"
        className="neu-raised grid grid-cols-1 gap-5 rounded-2xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-4 @lg:grid-cols-[1.2fr_1fr] @lg:items-center @lg:p-5"
      >
        <div className="min-w-0">
          <p className="jv-label flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--jv-cobalt)]">
            <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Margine libero reale · 30 giorni</span>
          </p>
          <p className="font-display jv-num mt-1.5 text-[clamp(1.7rem,3vw,2.45rem)] font-bold leading-tight tracking-tight text-[var(--jv-ink)]">
            {fmtEUR(margine)}
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--jv-text-faint)]">
            {liveMargine !== null && tags.length === 4 && !hasLocalF24
              ? "Dato live consolidato"
              : `Aggiornato ${fin.aggiornamento}`}
          </p>

          <div className="neu-inset jv-num mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-[var(--jv-inset)] px-3.5 py-2.5 text-[12.5px] text-[var(--jv-text-dim)]">
            <span>
              Saldo conti <strong className="font-semibold text-[var(--jv-ink)]">{fmtEUR(saldo)}</strong>
            </span>
            <span aria-hidden className="font-bold text-[var(--jv-text-faint)]">−</span>
            <span>
              Uscite certe <strong className="font-semibold text-[var(--jv-ink)]">{fmtEUR(fin.usciteCerte)}</strong>
            </span>
            <span aria-hidden className="font-bold text-[var(--jv-text-faint)]">=</span>
            <strong className="font-bold text-[var(--jv-cobalt)]">{fmtEUR(margine)}</strong>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2 text-[12px]">
            <span className="font-semibold text-[var(--jv-text-dim)]">Ripartizione per perimetro</span>
            <span className="jv-num font-semibold text-[var(--jv-ink)]">{fmtEUR(totalPerimetersSaldo)}</span>
          </div>

          <div
            className="neu-inset flex h-4 w-full gap-1 overflow-hidden rounded-full bg-[var(--jv-inset)] p-0.5"
            role="img"
            aria-label="Ripartizione del saldo tra i perimetri selezionati"
          >
            {activePerimeters.map((p) => {
              const pct = totalPerimetersSaldo > 0 ? (p.saldo / totalPerimetersSaldo) * 100 : 0;
              return (
                <span
                  key={p.id}
                  style={{ width: `${Math.max(pct, 3)}%`, backgroundColor: p.color }}
                  className="h-full rounded-full transition-all"
                  title={`${p.short}: ${fmtEUR(p.saldo)}`}
                />
              );
            })}
          </div>

          <ul className="grid grid-cols-1 gap-2 @sm:grid-cols-2">
            {activePerimeters.map((p) => (
              <li
                key={p.id}
                className="neu-raised flex items-center justify-between gap-2 rounded-xl bg-[var(--jv-inset)] px-3 py-2 text-[12px]"
              >
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--jv-text-dim)]">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden />
                  <span className="truncate">{p.short}</span>
                </span>
                <span className="jv-num shrink-0 font-semibold text-[var(--jv-ink)]">{fmtEUR(p.saldo)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Griglia operativa inferiore: Da fare adesso + Focus F24 */}
      <div className="grid grid-cols-1 gap-5 @lg:grid-cols-[1.45fr_1fr] @lg:items-start">
        <Panel title="Da fare adesso" aside={<span>in ordine di scadenza</span>}>
          <ul className="grid grid-cols-1 gap-2">
            {todo.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(t.target)}
                  className="jv-row neu-raised group flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--jv-inset)] px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_7%,var(--jv-inset))] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                >
                  <span className="block min-w-0 flex-1 basis-40 leading-snug">
                    <span className="block text-[12.5px] font-semibold text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">
                      {t.title}
                    </span>
                    <span className="jv-label mt-0.5 block">{relDays(t.days)}</span>
                  </span>
                  <TagChip tags={[t.tag]} />
                  <span className="jv-num shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">
                    {fmtEUR(t.amount)}
                  </span>
                  {t.critical && <Status tone="warn">Critica</Status>}
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[var(--jv-text-faint)] group-hover:text-[var(--jv-cobalt)]"
                    aria-hidden
                  />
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

        <Panel
          title="Focus F24 in scadenza"
          aside={<span>{f24.items.length > 0 ? `scadenza ${shortDay(F24_DUE)}` : "Nessuna delega"}</span>}
        >
          <div className="neu-raised flex flex-col gap-3 rounded-2xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="jv-num font-display text-[1.6rem] font-bold leading-none text-[var(--jv-amber-ink)]">
                {fmtEUR(f24.total)}
              </span>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--jv-text-faint)]">
                <Receipt className="h-3.5 w-3.5" aria-hidden />
                {f24.items.length} {f24.items.length === 1 ? "delega" : "deleghe"}
              </span>
            </div>

            {f24.items.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {f24.items.map((item) => (
                  <li
                    key={item.id}
                    className="jv-row neu-inset flex items-center justify-between gap-2 rounded-lg bg-[var(--jv-inset)] px-3 py-2 text-[12px]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-[var(--jv-ink)]">
                      {item.title}
                    </span>
                    <TagChip tags={[item.tag]} />
                    <span className="jv-num shrink-0 font-semibold text-[var(--jv-ink)]">
                      {fmtEUR(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="neu-inset rounded-lg bg-[var(--jv-inset)] px-3 py-3 text-center text-[12px] text-[var(--jv-text-faint)]">
                Nessun F24 aperto nei perimetri selezionati.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate("fisco")}
              className="jv-btn-primary mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[12.5px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
            >
              <span>Apri sezione Fisco &amp; F24</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </Panel>
      </div>
    </Page>
  );
}
