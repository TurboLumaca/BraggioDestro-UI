"use client";

import { useSectionActions } from "@/lib/jarvis/sections/actions-store";
import { CalendarClock, CreditCard, Repeat, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtEUR } from "@/lib/jarvis/format";
import {
  ADMIN_FEE,
  POLICIES,
  RENTS,
  SUBSCRIPTIONS,
  UTILITIES,
  fixedCostsMonthly,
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
  SegmentBar,
  Status,
  TagChip,
  hasActiveTag,
  useNotify,
  type BarTone,
  type SectionProps,
} from "./ui";

/*
  Costi fissi: tutto ciò che torna ogni mese o ogni anno, ridotto a un
  costo mensile equivalente (mensili + annuali ÷ 12, solo abbonamenti attivi).
  Stato come nella SRS 6.3: "in scadenza" entro 30 giorni, altrimenti a posto.
*/

const TABS_LIST = "h-auto w-full flex-wrap justify-start gap-1";
const TAB = "flex-none px-3 py-1.5 text-[14.5px]";

const dueTone = (days: number) => (days <= 30 ? ("warn" as const) : ("muted" as const));
const dueLabel = (days: number) => (days < 0 ? "Scaduto" : days <= 30 ? "In scadenza" : "A posto");

const nextYear = (d: string) => `${d.slice(0, 6)}${Number(d.slice(6)) + 1}`;

export function CostiFissi({ tags }: SectionProps) {
  const notify = useNotify();
  const renewed = useSectionActions((s) => s.renewedPolicies);
  const renewPolicy = useSectionActions((s) => s.renewPolicy);
  /* Compenso amministratore: pagato o no. Il bottone cambia con lo stato, così si vede il comportamento. */
  const adminPaid = useSectionActions((s) => s.adminPaid);
  const setAdminPaid = useSectionActions((s) => s.setAdminPaid);

  const rents = RENTS.filter((r) => hasActiveTag([r.tag], tags));
  const policies = POLICIES.filter((p) => hasActiveTag([p.tag], tags));
  const subs = SUBSCRIPTIONS.filter((s) => hasActiveTag([s.tag], tags));
  const utilities = UTILITIES.filter((u) => hasActiveTag([u.tag], tags));
  const adminOn = hasActiveTag([ADMIN_FEE.tag], tags);

  const policyDue = (id: string, expires: string) => (renewed.has(id) ? nextYear(expires) : expires);

  const monthly = fixedCostsMonthly(tags);
  const total = monthly.total;

  /* Prossime scadenze, tra tutte le voci. */
  const upcoming = [
    ...rents.map((r) => ({ what: `Affitto ${r.name}`, due: r.next, amount: r.amount })),
    ...policies.map((p) => ({ what: `Polizza ${p.name}`, due: policyDue(p.id, p.expires), amount: p.premium })),
    ...subs.filter((s) => s.active).map((s) => ({ what: s.name, due: s.renewal, amount: s.amount })),
    ...utilities.map((u) => ({ what: u.name, due: u.next, amount: u.amount })),
  ].filter((x) => /^\d\d\//.test(x.due));
  const within30 = upcoming.filter((x) => daysUntil(x.due) <= 30);
  const within30Total = within30.reduce((s, x) => s + x.amount, 0);
  const next = upcoming.length ? upcoming.reduce((m, x) => (daysUntil(x.due) < daysUntil(m.due) ? x : m)) : null;
  const activeSubs = subs.filter((s) => s.active);

  return (
    <Page>
      <Panel title="Quanto costa tenere in piedi lo studio" aside={<span>costo mensile equivalente</span>}>
        <KpiGrid>
          <Kpi
            tone="key"
            icon={Repeat}
            label="Totale al mese"
            value={fmtEUR(total)}
            sub="Compenso, affitti, abbonamenti, polizze, TARI"
          />
          <Kpi
            icon={CalendarClock}
            label="Prossimo addebito"
            value={next ? next.due.slice(0, 5) : "Nessuno"}
            sub={next ? `${next.what}, ${fmtEUR(next.amount)}` : undefined}
          />
          <Kpi
            tone={within30.length ? "warn" : "default"}
            icon={ShieldCheck}
            label="In scadenza, 30 giorni"
            value={within30.length}
            sub={`${fmtEUR(within30Total)} da coprire`}
          />
          <Kpi
            icon={CreditCard}
            label="Abbonamenti attivi"
            value={activeSubs.length}
            sub={`${subs.length - activeSubs.length} disdetti, non contati`}
          />
        </KpiGrid>
        <div className="mt-4">
          <SegmentBar
            label={`Costi fissi mensili: totale ${fmtEUR(total)}`}
            format={fmtEUR}
            parts={([
              { id: "admin", label: "Compenso amministratore", value: monthly.admin, tone: "cobalt" },
              { id: "rent", label: "Affitti", value: monthly.rent, tone: "bright" },
              { id: "subs", label: "Abbonamenti e licenze", value: monthly.subs, tone: "amber" },
              { id: "pol", label: "Polizze", value: monthly.policies, tone: "steel" },
              { id: "ut", label: "TARI e utenze", value: monthly.utilities, tone: "graphite" },
            ] as Array<{ id: string; label: string; value: number; tone: BarTone }>).filter((p) => p.value > 0)}
          />
        </div>
        {adminOn && (
          <Row className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <RowText
              title={`Compenso amministratore, ${ADMIN_FEE.month}`}
              sub={`Genio verso P.IVA, maturato, da saldare entro il ${ADMIN_FEE.due}`}
            />
            <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(ADMIN_FEE.amount)}</span>
            <Status tone={adminPaid ? "done" : "info"}>{adminPaid ? "Saldato" : ADMIN_FEE.state}</Status>
            {adminPaid ? (
              <Action
                aria-label="Annulla il saldo del compenso amministratore"
                onClick={() => {
                  setAdminPaid(false);
                  notify("Saldo annullato", `Il compenso torna da saldare entro il ${ADMIN_FEE.due}.`);
                }}
              >
                Annulla saldo
              </Action>
            ) : (
              <Action
                primary
                aria-label="Segna pagato il compenso amministratore"
                onClick={() => {
                  setAdminPaid(true);
                  notify("Compenso amministratore segnato come pagato", "Stato aggiornato a Saldato.");
                }}
              >
                Segna pagato
              </Action>
            )}
          </Row>
        )}
      </Panel>

      <Panel title="Dettaglio per voce">
        <Tabs defaultValue="affitti">
          <TabsList className={TABS_LIST} aria-label="Categorie di costo">
            <TabsTrigger className={TAB} value="affitti">Affitti ({rents.length})</TabsTrigger>
            <TabsTrigger className={TAB} value="polizze">Polizze ({policies.length})</TabsTrigger>
            <TabsTrigger className={TAB} value="abbonamenti">Abbonamenti ({subs.length})</TabsTrigger>
            <TabsTrigger className={TAB} value="utenze">TARI e utenze ({utilities.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="affitti" className="mt-3">
            <FilteredList
              label="Affitti"
              items={rents}
              getKey={(r) => r.id}
              empty="Nessun affitto per i perimetri selezionati"
              render={(r) => {
                const d = daysUntil(r.next);
                return (
                  <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <RowText
                      title={r.name}
                      sub={`Addebito il ${r.next}, ${relDays(d)}. Contratto fino al ${r.contractEnd}, rivalutazione ${r.revaluation}`}
                    />
                    <TagChip tags={[r.tag]} />
                    <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(r.amount)}</span>
                    <Status tone={dueTone(d)}>{dueLabel(d)}</Status>
                  </Row>
                );
              }}
            />
          </TabsContent>

          <TabsContent value="polizze" className="mt-3">
            <FilteredList
              label="Polizze"
              items={policies}
              getKey={(p) => p.id}
              empty="Nessuna polizza per i perimetri selezionati"
              render={(p) => {
                const done = renewed.has(p.id);
                const expires = policyDue(p.id, p.expires);
                const d = daysUntil(expires);
                return (
                  <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <RowText
                      title={p.name}
                      sub={`Scade il ${expires}, ${relDays(d)}. ${done ? "Avvisi riabilitati" : p.alerts}`}
                    />
                    <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">
                      {fmtEUR(p.premium)}
                      <span className="jv-label ml-1 font-normal">{p.period}</span>
                    </span>
                    <Status tone={dueTone(d)}>{dueLabel(d)}</Status>
                    {d <= 30 && (
                      <Action
                        aria-label={`Segna rinnovata la polizza ${p.name}`}
                        onClick={() => {
                          renewPolicy(p.id);
                          notify(`Polizza ${p.name} rinnovata`, `Nuova scadenza ${nextYear(p.expires)}, avvisi a 30, 15 e 3 giorni riabilitati.`);
                        }}
                      >
                        Segna rinnovata
                      </Action>
                    )}
                  </Row>
                );
              }}
            />
            <p className="jv-label mt-3 leading-relaxed">
              Avvisi Telegram alle 08:00 a 30, 15 e 3 giorni dalla scadenza, una sola volta per soglia.
            </p>
          </TabsContent>

          <TabsContent value="abbonamenti" className="mt-3">
            <FilteredList
              label="Abbonamenti"
              items={[...subs].sort((a, b) => Number(b.active) - Number(a.active))}
              getKey={(s) => s.id}
              empty="Nessun abbonamento per i perimetri selezionati"
              render={(s) => (
                <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <RowText
                    title={s.name}
                    sub={s.active ? `Rinnovo il ${s.renewal}, ${relDays(daysUntil(s.renewal))}` : s.renewal}
                  />
                  <TagChip tags={[s.tag]} />
                  <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">
                    {fmtEUR(s.amount)}
                    <span className="jv-label ml-1 font-normal">{s.cycle === "mensile" ? "al mese" : "l'anno"}</span>
                  </span>
                  <Status tone={s.active ? "info" : "muted"}>{s.active ? "Attivo" : "Disdetto"}</Status>
                </Row>
              )}
            />
            <p className="jv-label mt-3 leading-relaxed">
              Costo mensile degli attivi: <span className="jv-num font-semibold text-[var(--jv-ink)]">{fmtEUR(monthly.subs)}</span>, con gli
              annuali divisi per 12.
            </p>
          </TabsContent>

          <TabsContent value="utenze" className="mt-3">
            <FilteredList
              label="TARI e utenze"
              items={utilities}
              getKey={(u) => u.id}
              empty="Nessuna utenza per i perimetri selezionati"
              render={(u) => {
                const d = daysUntil(u.next);
                return (
                  <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <RowText title={u.name} sub={`${u.installment}${u.note ? `, ${u.note.toLowerCase()}` : ""}. Scadenza ${u.next}, ${relDays(d)}`} />
                    <TagChip tags={[u.tag]} />
                    <span className="jv-num shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtEUR(u.amount)}</span>
                    <Status tone={d <= 30 ? "info" : "muted"}>Da pagare</Status>
                  </Row>
                );
              }}
            />
          </TabsContent>
        </Tabs>
      </Panel>
    </Page>
  );
}
