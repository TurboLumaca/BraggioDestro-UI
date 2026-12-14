"use client";

import { CalendarClock, Clock, Film, ListChecks, NotebookText } from "lucide-react";
import { MEETINGS_TODAY, VIDEO_PIPELINE } from "@/lib/jarvis/data";
import { fmtNum } from "@/lib/jarvis/format";
import { FUTURE_MEETINGS, MEETING_NOTES } from "@/lib/jarvis/sections/riunioni";
import { useLiveNavBadge } from "@/lib/jarvis/hooks/use-video-count";
import { Kpi, KpiGrid, NavCard, Page, Panel, Row, RowText, Status, TagChip, hasActiveTag, type SectionProps } from "./ui";

/*
  Riunioni: cosa succede oggi, cosa è da sistemare e dove trovare note e
  registrazioni. Le tre sottosezioni portano il numero che le riguarda.
*/

const STATE = {
  "in-corso": { label: "In corso", tone: "live" },
  prossima: { label: "Prossima", tone: "info" },
  confermata: { label: "Confermata", tone: "muted" },
  "da-spostare": { label: "Da spostare", tone: "warn" },
} as const;

export function Riunioni({ tags, onNavigate }: SectionProps) {
  const today = MEETINGS_TODAY.filter((m) => hasActiveTag(m.tags, tags));
  const future = FUTURE_MEETINGS.filter((m) => hasActiveTag(m.tags, tags));
  const notes = MEETING_NOTES.filter((n) => hasActiveTag(n.tags, tags));
  const ready = notes.filter((n) => n.status === "pronta");
  const openActions = ready.flatMap((n) => n.actions ?? []).filter((a) => !a.done).length;
  const toMove = today.filter((m) => m.state === "da-spostare").length + future.filter((m) => m.state === "da-spostare").length;
  const next = today.find((m) => m.state === "prossima");
  const vp = VIDEO_PIPELINE;
  const liveVideoCount = useLiveNavBadge("archivio-video", String(vp.totaleVideo));
  const todayLabel = new Date().toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={CalendarClock} label="Oggi" value={`${today.length} riunioni`} sub={`${today.filter((m) => m.state === "in-corso").length} in corso`} />
        <Kpi
          icon={Clock}
          label="Prossima"
          value={next?.time ?? "Nessuna"}
          sub={next ? next.title : "Per oggi non c'è altro"}
        />
        <Kpi tone={toMove ? "warn" : "default"} icon={ListChecks} label="Da spostare" value={toMove} sub={toMove ? "Scegli un orario libero" : "Nessun conflitto"} />
        <Kpi icon={Film} label="Serate in archivio" value={liveVideoCount ?? vp.totaleVideo} sub="Trascrizioni FTS5 pronte" />
      </KpiGrid>

      <Panel title="Oggi" aside={<span>{todayLabel}</span>}>
        <ul aria-label="Riunioni di oggi" className="grid gap-2">
          {today.map((m) => (
            <li key={m.id}>
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="jv-num w-11 shrink-0 text-[13px] font-semibold text-[var(--jv-ink)]">{m.time}</span>
                <RowText title={m.title} sub={`con ${m.tutor}, ${m.place}, ${m.duration}`} />
                <TagChip tags={m.tags} />
                <Status tone={STATE[m.state].tone}>{STATE[m.state].label}</Status>
              </Row>
            </li>
          ))}
          {today.length === 0 && (
            <li className="rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
              <span className="jv-label">Nessuna riunione per i perimetri selezionati</span>
            </li>
          )}
        </ul>
      </Panel>

      <Panel title="Le tre sezioni">
        <ul className="grid grid-cols-1 gap-2.5 @lg:grid-cols-3">
          <li>
            <NavCard
              icon={CalendarClock}
              title="Riunioni future"
              value={`${future.length} in arrivo`}
              sub={`Prossima ${future[0]?.date.slice(0, 5) ?? "—"}, fino al 18/12`}
              onClick={() => onNavigate("riunioni-future")}
            />
          </li>
          <li>
            <NavCard
              icon={NotebookText}
              title="Note sulle riunioni"
              value={`${openActions} azioni aperte`}
              sub={`${ready.length} note pronte, ${notes.length - ready.length} in elaborazione`}
              onClick={() => onNavigate("riunioni-note")}
            />
          </li>
          <li>
            <NavCard
              icon={Film}
              title="Archivio video"
              value={`${fmtNum(vp.totaleVideo)} video`}
              sub={`${fmtNum(vp.catalogati)} catalogati, ${vp.completatiOggi} completati oggi`}
              onClick={() => onNavigate("archivio-video")}
            />
          </li>
        </ul>
      </Panel>
    </Page>
  );
}
