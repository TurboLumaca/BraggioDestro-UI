"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, DatabaseZap, HardDrive, ListVideo, Loader2, ServerCog } from "lucide-react";
import { liveApi, type LiveSystemStatus } from "@/lib/jarvis/gateways/live-api";
import { AreaSparkline, BarSparkline } from "@/components/charts/sparkline";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VIDEO_PIPELINE } from "@/lib/jarvis/data";
import {
  JOBS_WEEK,
  MONITOR_MILESTONES,
  MONITOR_REVIEW,
  MONITOR_SERVICES,
  NAS_TREND,
  PROJECTS,
  type Milestone,
} from "@/lib/jarvis/sections/progetti";
import { daysUntil, relDays, shortDay } from "@/lib/jarvis/sections/scenario";
import { cn } from "@/lib/utils";
import { Bar, Kpi, KpiGrid, Page, Panel, Row, RowText, Status, type SectionProps } from "./ui";

/*
  Monitor Braggio 2.0: scheda del progetto in due viste. Lo stato di sistema
  è ciò che le API già pronte restituiscono (RNF-O1: servizi, NAS, backup,
  coda video, UPS). L'avanzamento dice cosa manca per avere la pagina di
  stato dentro Braggio Destro.
*/

const TABS_LIST = "h-auto w-full flex-wrap justify-start gap-1";
const TAB = "flex-none px-3 py-1.5 text-[14.5px]";

const STEP: Record<Milestone["state"], { label: string; tone: "done" | "info" | "muted"; icon: typeof CheckCircle2 }> = {
  fatto: { label: "Fatto", tone: "done", icon: CheckCircle2 },
  "in-corso": { label: "In corso", tone: "info", icon: Loader2 },
  pianificato: { label: "Pianificato", tone: "muted", icon: CircleDashed },
};

const project = PROJECTS.find((p) => p.id === "PR-1")!;

export function MonitorBraggio(_props: SectionProps) {
  const [liveStatus, setLiveStatus] = useState<LiveSystemStatus | null>(null);

  useEffect(() => {
    let active = true;
    void liveApi.getStatus().then((st) => {
      if (active && st) setLiveStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const vp = VIDEO_PIPELINE;
  const nasUsed = NAS_TREND[NAS_TREND.length - 1];
  const nasGrowth = nasUsed - NAS_TREND[0];
  const nasFreePct = liveStatus && liveStatus.disk_total_gb > 0
    ? Math.round((liveStatus.disk_free_gb / liveStatus.disk_total_gb) * 100)
    : Math.round(((vp.storageTotal - nasUsed) / vp.storageTotal) * 100);
  /* Giorni al 90% di spazio usato, al ritmo degli ultimi 30 giorni. */
  const daysToAlert = Math.round((vp.storageTotal * 0.9 - nasUsed) / (nasGrowth / (NAS_TREND.length - 1)));
  const okCount = MONITOR_SERVICES.filter((s) => s.ok).length;

  const diskLabel = liveStatus
    ? `${liveStatus.disk_free_gb.toLocaleString("it-IT", { maximumFractionDigits: 1 })} GB`
    : `${(vp.storageTotal - nasUsed).toLocaleString("it-IT", { maximumFractionDigits: 2 })} TB`;
  const aiModelSub = liveStatus?.llm_provider
    ? `AI: ${liveStatus.llm_provider} (${liveStatus.llm_model ?? "auto"})`
    : "Nessun errore segnalato";
  const videoCountValue = liveStatus?.videos_count ?? vp.inCoda;
  const videoCountSub = liveStatus
    ? `${(liveStatus.fts_segments_count ?? 0).toLocaleString("it-IT")} segmenti FTS5 · ${liveStatus.worker_paused ? "worker in pausa" : "worker attivo"}`
    : `${vp.inElaborazione} in elaborazione ora`;

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={ServerCog} label="Servizi attivi" value={`${okCount} su ${MONITOR_SERVICES.length}`} sub={aiModelSub} />
        <Kpi
          icon={HardDrive}
          label="Spazio libero"
          value={diskLabel}
          sub={`${nasFreePct}% libero, avviso sotto il 10%`}
        />
        <Kpi
          icon={DatabaseZap}
          label="Database"
          value={liveStatus ? liveStatus.db_dialect.toUpperCase() : "03:00"}
          sub={liveStatus ? `Aggiornato ${liveStatus.server_today}` : "Completato, 24 minuti"}
        />
        <Kpi icon={ListVideo} label="Serate in archivio" value={videoCountValue} sub={videoCountSub} />
      </KpiGrid>

      <Tabs defaultValue="stato">
        <TabsList className={TABS_LIST} aria-label="Monitor Braggio 2.0">
          <TabsTrigger className={TAB} value="stato">Stato di sistema</TabsTrigger>
          <TabsTrigger className={TAB} value="avanzamento">Avanzamento del progetto</TabsTrigger>
        </TabsList>

        <TabsContent value="stato" className="mt-4 flex flex-col gap-6">
          <Panel title="Servizi" aside={<span>letti dalle API alle 08:47</span>}>
            <ul aria-label="Stato dei servizi" className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
              {MONITOR_SERVICES.map((s) => (
                <li key={s.id}>
                  <Row className="flex h-full items-start gap-2.5">
                    <CheckCircle2
                      className={cn("mt-0.5 h-4 w-4 shrink-0", s.ok ? "text-[var(--jv-cobalt)]" : "text-[var(--jv-amber-ink)]")}
                      role="img"
                      aria-label={s.ok ? "Funzionante" : "Da controllare"}
                    />
                    <RowText title={s.label} sub={s.detail} className="basis-auto" />
                    <span className="jv-num shrink-0 text-right text-[14px] font-semibold text-[var(--jv-ink)]">{s.value}</span>
                  </Row>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Spazio sul NAS, ultimi 30 giorni" aside={<span className="jv-num">+{nasGrowth.toLocaleString("it-IT", { maximumFractionDigits: 2 })} TB</span>}>
            <AreaSparkline
              data={NAS_TREND.map((v, i) => ({ i, v }))}
              dataKey="v"
              height={80}
              fill="gradient"
              fillOpacity={0.2}
              strokeWidth={1.8}
              endDot
              aria-label={`Spazio usato sul NAS negli ultimi 30 giorni, da ${NAS_TREND[0]} a ${nasUsed} terabyte`}
            />
            <p className="jv-label mt-2 leading-relaxed">
              Al ritmo di questo mese l&apos;avviso del 10% di spazio libero scatta tra circa {Math.round(daysToAlert / 30)} mesi.
            </p>
          </Panel>

          <Panel title="Video elaborati al giorno" aside={<span>dal {shortDay(JOBS_WEEK[0].date)} al {shortDay(JOBS_WEEK[JOBS_WEEK.length - 1].date)}</span>}>
            <BarSparkline
              data={JOBS_WEEK}
              dataKey="n"
              height={64}
              barGap={8}
              barRadius={3}
              aria-label={`Video elaborati: ${JOBS_WEEK.map((d) => `${d.day} ${d.n}`).join(", ")}`}
            />
            <div className="jv-label jv-num mt-1.5 grid grid-cols-7 text-center">
              {JOBS_WEEK.map((d) => (
                <span key={d.day}>
                  {d.day}: {d.n}
                </span>
              ))}
            </div>
          </Panel>

          <p className="jv-label max-w-[62ch] leading-relaxed">
            Anteprima: i dati vengono dalle API già pronte. La pagina di stato dentro Braggio Destro arriva con l&apos;interfaccia del {shortDay(MONITOR_MILESTONES.find((m) => m.id === "MS-4")!.date)}.
          </p>
        </TabsContent>

        <TabsContent value="avanzamento" className="mt-4 flex flex-col gap-6">
          <Panel title="Dove siamo" aside={<span>Responsabile {project.owner}</span>}>
            <div className="flex items-center gap-3">
              <Bar value={project.progress} label={`Monitor Braggio 2.0: avanzamento ${project.progress}%`} className="flex-1" />
              <span className="jv-num w-10 shrink-0 text-right text-[15px] font-semibold text-[var(--jv-ink)]">{project.progress}%</span>
            </div>
            <p className="mt-2 max-w-[62ch] text-[14.5px] leading-relaxed text-[var(--jv-text-dim)]">
              Le API sono pronte. Il design della dashboard è in corso, la revisione è il {shortDay(MONITOR_REVIEW)} alle 11:00. L&apos;interfaccia parte dopo l&apos;approvazione.
            </p>
          </Panel>

          <Panel title="Tappe">
            <ol aria-label="Tappe del progetto" className="relative grid gap-2">
              {MONITOR_MILESTONES.map((m) => {
                const st = STEP[m.state];
                const Icon = st.icon;
                const d = daysUntil(m.date);
                return (
                  <li key={m.id}>
                    <Row className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
                      <Icon
                        aria-hidden
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          m.state === "pianificato" ? "text-[var(--jv-text-faint)]" : "text-[var(--jv-cobalt)]",
                          m.state === "in-corso" && "motion-safe:animate-spin",
                        )}
                      />
                      <RowText title={m.label} sub={m.state === "fatto" ? m.detail : `${m.detail} Scade ${relDays(d)}.`} />
                      <span className="jv-num shrink-0 text-[14px] text-[var(--jv-text-dim)]">{m.date.slice(0, 5)}</span>
                      <Status tone={st.tone}>{st.label}</Status>
                    </Row>
                  </li>
                );
              })}
            </ol>
          </Panel>

          <Panel title="Cosa mostrerà la pagina di stato">
            <ul className="list-disc space-y-1 pl-4 text-[14.5px] leading-relaxed text-[var(--jv-text-dim)] marker:text-[var(--jv-steel)]">
              <li>Servizi attivi e fermi, con l&apos;ora dell&apos;ultimo controllo.</li>
              <li>Spazio libero sul NAS e sui dischi, con l&apos;avviso sotto il 10%.</li>
              <li>Esito dell&apos;ultimo backup e coda dei video.</li>
              <li>Stato dell&apos;UPS e autonomia residua.</li>
              <li>Solo per l&apos;Owner, con avviso su Telegram se un servizio si ferma.</li>
            </ul>
          </Panel>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
