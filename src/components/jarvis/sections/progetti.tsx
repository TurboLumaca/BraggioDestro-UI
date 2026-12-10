"use client";

import { ArrowRight, CalendarCheck2, FolderKanban, Gauge, TriangleAlert } from "lucide-react";
import { PROJECTS, type Health } from "@/lib/jarvis/sections/progetti";
import { daysUntil, parseIt, relDays } from "@/lib/jarvis/sections/scenario";
import {
  Action,
  Bar,
  FilteredList,
  Kpi,
  KpiGrid,
  Page,
  Panel,
  Row,
  Status,
  TagChip,
  hasActiveTag,
  type SectionProps,
} from "./ui";

/*
  Progetti: i lavori in corso dello studio, ognuno con responsabile,
  avanzamento e prossima tappa. Monitor Braggio 2.0 ha la sua scheda.
*/

const HEALTH: Record<Health, { label: string; tone: "muted" | "warn" | "info" }> = {
  "nei-tempi": { label: "Nei tempi", tone: "muted" },
  "da-seguire": { label: "Da seguire", tone: "warn" },
  fermo: { label: "Fermo", tone: "warn" },
};

export function Progetti({ tags, onNavigate }: SectionProps) {
  const projects = PROJECTS.filter((p) => hasActiveTag(p.tags, tags));
  const avg = projects.length ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length) : 0;
  const watch = projects.filter((p) => p.health !== "nei-tempi").length;
  const nextM = projects.length
    ? projects.reduce((m, p) => (parseIt(p.nextMilestone.date) < parseIt(m.nextMilestone.date) ? p : m))
    : null;

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={FolderKanban} label="Progetti attivi" value={projects.length} sub="Aperti nei perimetri selezionati" />
        <Kpi icon={Gauge} label="Avanzamento medio" value={`${avg}%`} sub="Media dei progetti" />
        <Kpi
          tone={watch ? "warn" : "default"}
          icon={TriangleAlert}
          label="Da seguire"
          value={watch}
          sub={watch ? "Chiedono attenzione" : "Tutti nei tempi"}
        />
        <Kpi
          icon={CalendarCheck2}
          label="Prossima tappa"
          value={nextM ? nextM.nextMilestone.date.slice(0, 5) : "—"}
          sub={nextM ? `${nextM.nextMilestone.label}, ${relDays(daysUntil(nextM.nextMilestone.date))}` : undefined}
        />
      </KpiGrid>

      <Panel title="Progetti in corso" aside={<span>{projects.length} progetti</span>}>
        <FilteredList
          label="Progetti"
          items={projects}
          getKey={(p) => p.id}
          empty="Nessun progetto per i perimetri selezionati"
          from="y"
          render={(p) => {
            const h = HEALTH[p.health];
            return (
              <Row className="flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0 flex-1 basis-44">
                    <h3 className="text-[13px] font-semibold leading-snug text-[var(--jv-ink)]">{p.name}</h3>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--jv-text-dim)]">{p.summary}</p>
                  </div>
                  <Status tone={h.tone}>{h.label}</Status>
                </div>
                <div className="flex items-center gap-3">
                  <Bar value={p.progress} label={`${p.name}: avanzamento ${p.progress}%`} className="flex-1" />
                  <span className="jv-num w-9 shrink-0 text-right text-[12px] font-semibold text-[var(--jv-ink)]">{p.progress}%</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <p className="jv-label">
                    {p.owner}. Prossima tappa: {p.nextMilestone.label}, {p.nextMilestone.date.slice(0, 5)}
                  </p>
                  <span className="flex items-center gap-3">
                    <TagChip tags={p.tags} />
                    {p.section && (
                      <Action onClick={() => onNavigate(p.section!)} aria-label={`Apri la scheda di ${p.name}`}>
                        Apri la scheda <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </Action>
                    )}
                  </span>
                </div>
              </Row>
            );
          }}
        />
      </Panel>
    </Page>
  );
}
