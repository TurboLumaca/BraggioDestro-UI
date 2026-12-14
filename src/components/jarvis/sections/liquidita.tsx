"use client";

import { ArrowDownRight, ArrowUpRight, Landmark, Scale, Upload, Wallet } from "lucide-react";
import { AreaSparkline } from "@/components/charts/sparkline";
import {
  ENTITY_OF_TAG,
  PERIMETER_TAGS,
  SDI_INVOICES,
  financeFrameForTags,
  type SdiInvoice,
} from "@/lib/jarvis/data";
import { fmtEUR, fmtEURCompact, fmtEURSigned } from "@/lib/jarvis/format";
import { daysUntil, parseIt, plusDays, relDays } from "@/lib/jarvis/sections/scenario";
import { AnimatedNumber } from "@/components/jarvis/motion-primitives";
import { useSectionActions } from "@/lib/jarvis/sections/actions-store";
import {
  Action,
  Bar,
  FilteredList,
  Kpi,
  KpiGrid,
  Page,
  Panel,
  Row,
  RowText,
  SegmentBar,
  Status,
  TagChip,
  useNotify,
  type SectionProps,
} from "./ui";

/*
  Liquidità: la doppia cornice (saldo, uscite certe, margine libero reale)
  sempre insieme, poi da dove viene il margine, dove va e cosa sta per entrare.
  Il margine non conta gli incassi attesi: entrano quando arrivano sul conto.
*/

const ENTITY_TAG = (id: string) => PERIMETER_TAGS.find((t) => ENTITY_OF_TAG[t.id] === id)?.id ?? "GENIO";

/** Pagamento atteso per le fatture emesse: 30 giorni dall'emissione. */
const expectedPayment = (issued: string) => plusDays(issued, 30);
const INVOICE_TAG: Record<string, "GENIO" | "LBC"> = {
  "FT-2026-119": "GENIO",
  "FT-2026-118": "GENIO",
  "FT-2026-114": "LBC",
};

const SDI_LABEL: Record<SdiInvoice["status"], { label: string; tone: "info" | "done" | "warn" }> = {
  "in-invio": { label: "In invio allo SDI", tone: "info" },
  accettata: { label: "Accettata", tone: "done" },
  "da-registrare": { label: "Da registrare", tone: "warn" },
};

const dueSort = (due: string) => (/^\d\d\/\d\d\/\d{4}$/.test(due) ? parseIt(due).getTime() : Number.POSITIVE_INFINITY);

export function Liquidita({ tags }: SectionProps) {
  const notify = useNotify();
  const paidF24 = useSectionActions((s) => s.paidF24);
  const fin = financeFrameForTags(tags, paidF24);
  const activeTags = PERIMETER_TAGS.filter((t) => tags.includes(t.id));
  const frames = activeTags.map((t) => financeFrameForTags([t.id], paidF24));

  const outflows = frames
    .flatMap((f) => f.componentiUscite.map((c) => ({ ...c, tag: ENTITY_TAG(f.entityId), id: `${f.entityId}-${c.label}` })))
    .sort((a, b) => dueSort(a.due) - dueSort(b.due) || b.amount - a.amount);
  const dated = outflows.filter((o) => Number.isFinite(dueSort(o.due)));
  const undated = outflows.filter((o) => !Number.isFinite(dueSort(o.due)));
  const undatedTotal = undated.reduce((s, o) => s + o.amount, 0);

  const invoices = SDI_INVOICES.filter((i) => tags.includes(INVOICE_TAG[i.id] ?? "GENIO"));
  const expected = invoices.reduce((s, i) => s + i.amount, 0);

  const first = fin.trend[0];
  const last = fin.trend[fin.trend.length - 1];

  return (
    <Page>
      <Panel
        title="Saldo, uscite e margine"
        aside={
          <>
            <span>{fin.chips.sede}</span>
            <span>{fin.chips.periodo}</span>
            <span>Aggiornato {fin.aggiornamento}</span>
          </>
        }
      >
        <KpiGrid className="@xl:grid-cols-3">
          <Kpi
            icon={Wallet}
            label="Saldo conto"
            value={<AnimatedNumber value={fin.saldo} format={fmtEURCompact} delay={0.1} />}
            sub={
              <span className="jv-num inline-flex items-center gap-1">
                {fin.variazioneMese >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
                )}
                {fmtEURSigned(fin.variazioneMese)} in 30 giorni
              </span>
            }
          />
          <Kpi
            icon={Scale}
            label="Uscite certe, 30 giorni"
            value={<AnimatedNumber value={fin.usciteCerte} format={fmtEURCompact} delay={0.2} />}
            sub={`${outflows.length} impegni, ${dated.length} con data`}
          />
          <Kpi
            tone="key"
            icon={Landmark}
            label="Margine libero reale"
            className="order-first col-span-2 @xl:order-none @xl:col-span-1"
            value={<AnimatedNumber value={fin.margineLibero} format={fmtEURCompact} delay={0.3} />}
            sub="Saldo meno uscite certe: quanto puoi spendere"
          />
        </KpiGrid>

        <div className="mt-4">
          <SegmentBar
            label={`Il saldo di ${fmtEUR(fin.saldo)} si divide in ${fmtEUR(fin.usciteCerte)} di uscite certe e ${fmtEUR(fin.margineLibero)} di margine`}
            format={fmtEURCompact}
            parts={[
              { id: "u", label: "Uscite certe", value: fin.usciteCerte, tone: "amber" },
              { id: "m", label: "Margine libero", value: fin.margineLibero, tone: "cobalt" },
            ]}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Action primary onClick={() => notify("Aggiornamento del saldo", "Inserisci il saldo di ogni conto: lo storico conserva data e utente.")}>
            <Wallet className="h-3.5 w-3.5" aria-hidden /> Aggiorna i saldi
          </Action>
          <Action onClick={() => notify("Estratto conto da importare", "Carica un file CSV: i movimenti nuovi aggiornano i saldi.")}>
            <Upload className="h-3.5 w-3.5" aria-hidden /> Importa estratto conto
          </Action>
        </div>
      </Panel>

      <Panel
        title="Andamento del saldo, ultimi 30 giorni"
        aside={
          <span className="jv-num">
            {fmtEURCompact(first)} → {fmtEURCompact(last)}
          </span>
        }
      >
        <AreaSparkline
          data={fin.trend.map((v, i) => ({ i, v }))}
          dataKey="v"
          height={84}
          fill="gradient"
          fillOpacity={0.2}
          strokeWidth={1.8}
          endDot
          dataTransitionDuration={500}
          aria-label={`Andamento del saldo ${fin.chips.sede} negli ultimi 30 giorni, da ${fmtEURCompact(first)} a ${fmtEURCompact(last)}`}
        />
      </Panel>

      <Panel title="Per perimetro" aside={<span>{frames.length} su 4 perimetri</span>}>
        <FilteredList
          label="Saldo e margine per perimetro"
          items={activeTags.map((t, i) => ({ tag: t, frame: frames[i] }))}
          getKey={(r) => r.tag.id}
          empty="Nessun perimetro selezionato"
          render={({ tag, frame }) => (
            <Row>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--jv-ink)]">
                  <span className="h-2 w-2 rounded-full" style={{ background: tag.color }} aria-hidden />
                  {tag.label}
                </span>
                <span className="jv-num text-[15px] font-semibold text-[var(--jv-ink)]">
                  {fmtEUR(frame.margineLibero)}
                  <span className="jv-label ml-1.5 font-normal">margine</span>
                </span>
              </div>
              <Bar
                className="mt-2"
                value={frame.margineLibero}
                max={frame.saldo}
                tone="cobalt"
                label={`${tag.label}: margine libero ${fmtEUR(frame.margineLibero)} su un saldo di ${fmtEUR(frame.saldo)}`}
              />
              <p className="jv-label jv-num mt-1.5 flex flex-wrap gap-x-4">
                <span>Saldo {fmtEUR(frame.saldo)}</span>
                <span>Uscite {fmtEUR(frame.usciteCerte)}</span>
                <span className={frame.variazioneMese < 0 ? "!text-[var(--jv-amber-ink)]" : undefined}>
                  {fmtEURSigned(frame.variazioneMese)} in 30 gg
                </span>
              </p>
            </Row>
          )}
        />
      </Panel>

      <Panel title="Uscite certe, in ordine di data" aside={<span className="jv-num">{fmtEUR(fin.usciteCerte)}</span>}>
        <FilteredList
          label="Uscite con data"
          items={dated}
          getKey={(o) => o.id}
          empty="Nessuna uscita con data per i perimetri selezionati"
          render={(o) => {
            const d = daysUntil(o.due);
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="jv-num w-[3.2rem] shrink-0 text-[14.5px] font-semibold text-[var(--jv-ink)]">{o.due.slice(0, 5)}</span>
                <RowText title={o.label} sub={relDays(d)} />
                <TagChip tags={[o.tag]} />
                <span className="jv-num ml-auto shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(o.amount)}</span>
              </Row>
            );
          }}
        />
        {undated.length > 0 && (
          <div className="mt-4">
            <p className="jv-label mb-1.5">
              Senza data fissa, <span className="jv-num">{fmtEUR(undatedTotal)}</span>
            </p>
            <ul aria-label="Uscite senza data fissa" className="grid gap-x-6 gap-y-1 @xl:grid-cols-2">
              {undated.map((u) => (
                <li key={u.id} className="flex items-baseline justify-between gap-3 text-[14.5px]">
                  <span className="flex min-w-0 items-center gap-2 text-[var(--jv-text-dim)]">
                    <span>{u.label}</span>
                    <TagChip tags={[u.tag]} />
                  </span>
                  <span className="jv-num shrink-0 text-[var(--jv-ink)]">{fmtEUR(u.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      <Panel
        title="Incassi attesi"
        aside={
          <>
            <span>Non contano nel margine</span>
            <span className="jv-num">{fmtEUR(expected)}</span>
          </>
        }
      >
        <FilteredList
          label="Fatture emesse"
          items={invoices}
          getKey={(i) => i.id}
          empty="Nessuna fattura per i perimetri selezionati"
          render={(inv) => {
            const st = SDI_LABEL[inv.status];
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <RowText
                  title={
                    <>
                      <span className="jv-num">{inv.id}</span>, {inv.subject}
                    </>
                  }
                  sub={`Emessa il ${inv.issued}, pagamento atteso il ${expectedPayment(inv.issued)}`}
                />
                <Status tone={st.tone}>{st.label}</Status>
                <span className="jv-num ml-auto shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(inv.amount)}</span>
              </Row>
            );
          }}
        />
      </Panel>
    </Page>
  );
}
