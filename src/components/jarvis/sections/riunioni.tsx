"use client";

import { TODAY_IT } from "@/lib/jarvis/sections/scenario";
import { CalendarClock, Clock, Film, ListChecks, NotebookText } from "lucide-react";
import { VIDEO_PIPELINE } from "@/lib/jarvis/data";
import { fmtDateHuman, fmtMinutes } from "@/lib/jarvis/chat/time";
import type { MeetingListItem } from "@/lib/jarvis/chat/types";
import { todayStates, useAgenda, useNowMinutes, withWhom, type TodayState } from "./use-agenda";
import { fmtNum } from "@/lib/jarvis/format";
import { MEETING_NOTES } from "@/lib/jarvis/sections/riunioni";
import { Kpi, KpiGrid, NavCard, Page, Panel, Row, RowText, Status, TagChip, hasActiveTag, type SectionProps } from "./ui";

/*
  Riunioni: cosa succede oggi, cosa è da sistemare e dove trovare note e
  registrazioni. Le tre sottosezioni portano il numero che le riguarda.
*/

const STATE: Record<TodayState, { label: string; tone: "live" | "info" | "muted" | "warn" }> = {
  "in-corso": { label: "In corso", tone: "live" },
  prossima: { label: "Prossima", tone: "info" },
  confermata: { label: "Confermata", tone: "muted" },
  conclusa: { label: "Conclusa", tone: "muted" },
  "in-attesa": { label: "In attesa", tone: "info" },
  "da-spostare": { label: "Da spostare", tone: "warn" },
};

const tagsOf = (m: MeetingListItem) => m.tags ?? ["GENIO"];

export function Riunioni({ tags, onNavigate }: SectionProps) {
  const { agenda, status } = useAgenda();
  const now = useNowMinutes();
  const all = (agenda?.meetings ?? []).filter((m) => hasActiveTag(tagsOf(m), tags));
  const today = all.filter((m) => m.date === agenda?.today);
  const future = all.filter((m) => m.date !== agenda?.today);
  const states = todayStates(today, now);
  const notes = MEETING_NOTES.filter((n) => hasActiveTag(n.tags, tags));
  const ready = notes.filter((n) => n.status === "pronta");
  const openActions = ready.flatMap((n) => n.actions ?? []).filter((a) => !a.done).length;
  const toMove = all.filter((m) => m.state === "da-spostare").length;
  const next = today.find((m) => states.get(m.id) === "prossima");
  const vp = VIDEO_PIPELINE;

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={CalendarClock} label="Oggi" value={`${today.length} riunioni`} sub={`${today.filter((m) => states.get(m.id) === "in-corso").length} in corso`} />
        <Kpi
          icon={Clock}
          label="Prossima"
          value={next ? fmtMinutes(next.start) : "Nessuna"}
          sub={next ? next.title : "Per oggi non c'è altro"}
        />
        <Kpi tone={toMove ? "warn" : "default"} icon={ListChecks} label="Da spostare" value={toMove} sub={toMove ? "Scegli un orario libero" : "Nessun conflitto"} />
        <Kpi icon={Film} label="Video in elaborazione" value={vp.inElaborazione} sub={`${vp.inCoda} in coda sul NAS`} />
      </KpiGrid>

      <Panel title="Oggi" aside={<span>{TODAY_IT}</span>}>
        <ul aria-label="Riunioni di oggi" className="grid gap-2">
          {today.map((m) => (
            <li key={m.id}>
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="jv-num w-11 shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtMinutes(m.start)}</span>
                <RowText title={m.title} sub={`con ${withWhom(m)}, ${m.place}, ${m.end - m.start} min`} />
                <TagChip tags={tagsOf(m)} />
                <Status tone={STATE[states.get(m.id) ?? "confermata"].tone}>{STATE[states.get(m.id) ?? "confermata"].label}</Status>
              </Row>
            </li>
          ))}
          {today.length === 0 && (
            <li className="rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
              <span className="jv-label">{!agenda ? (status === "loading" ? "Carico le riunioni…" : "Il gestionale non risponde.") : "Nessuna riunione per i perimetri selezionati"}</span>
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
              sub={future.length ? `Prossima ${fmtDateHuman(future[0].date)}, ultima ${fmtDateHuman(future[future.length - 1].date)}` : "Nessuna in programma"}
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
