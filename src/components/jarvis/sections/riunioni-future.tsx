"use client";

import { useState } from "react";
import { ArrowRight, CalendarClock, CalendarX2, Clock, Video } from "lucide-react";
import { MEETINGS_TODAY, type Meeting } from "@/lib/jarvis/data";
import { FUTURE_MEETINGS, MOVE_PROPOSALS, type FutureMeeting, type MoveProposal } from "@/lib/jarvis/sections/riunioni";
import { TODAY_IT, longDay, relDays, daysUntil, shortDay } from "@/lib/jarvis/sections/scenario";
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
  TagChip,
  hasActiveTag,
  useNotify,
  type SectionProps,
  type StatusTone,
} from "./ui";
import { MeetingNotes } from "./gestionale-panels";

/*
  Riunioni future: l'agenda di oggi con gli stati espliciti e i conflitti
  da risolvere, poi i prossimi giorni raggruppati per data.
*/

const DAY_START = 9 * 60;
const DAY_END = 18 * 60;
const NOW = 11 * 60 + 20;
const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const DURATION: Record<string, number> = { "45 min": 45, "60 min": 60, "90 min": 90 };

const STATE: Record<Meeting["state"], { label: string; tone: StatusTone; fill: string }> = {
  "in-corso": { label: "In corso", tone: "live", fill: "var(--jv-amber)" },
  prossima: { label: "Prossima", tone: "info", fill: "var(--jv-cobalt-bright)" },
  confermata: { label: "Confermata", tone: "muted", fill: "var(--jv-steel)" },
  "da-spostare": { label: "Da spostare", tone: "warn", fill: "var(--jv-amber-ink)" },
};

const FUTURE_STATE: Record<FutureMeeting["state"], { label: string; tone: "info" | "warn" | "muted" }> = {
  confermata: { label: "Confermata", tone: "muted" },
  "in-attesa": { label: "In attesa di conferma", tone: "info" },
  "da-spostare": { label: "Da spostare", tone: "warn" },
};

function Proposals({ items, onPick }: { items: MoveProposal[]; onPick: (p: MoveProposal) => void }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2 pt-1" role="group" aria-label="Orari proposti">
      <span className="jv-label">Orari liberi:</span>
      {items.map((p) => (
        <Action key={p.id} onClick={() => onPick(p)} title={p.note}>
          {p.label}
        </Action>
      ))}
    </div>
  );
}

export function RiunioniFuture({ tags, onNavigate }: SectionProps) {
  const notify = useNotify();
  /* Riunioni spostate da questa schermata: id → nuovo orario. */
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<ReadonlySet<string>>(new Set());

  const today = MEETINGS_TODAY.filter((m) => hasActiveTag(m.tags, tags));
  const future = FUTURE_MEETINGS.filter((m) => hasActiveTag(m.tags, tags));
  const stateOf = (m: Meeting): Meeting["state"] => (moved[m.id] ? "confermata" : m.state);
  const toMove = today.filter((m) => stateOf(m) === "da-spostare").length + future.filter((m) => m.state === "da-spostare" && !moved[m.id]).length;
  const next = today.find((m) => stateOf(m) === "prossima");

  const days = Array.from(new Set(future.map((m) => m.date)));

  const ask = (id: string) => setAsking((s) => new Set(s).add(id));
  const move = (id: string, title: string, p: MoveProposal) => {
    setMoved((m) => ({ ...m, [id]: p.label }));
    notify("Riunione spostata", `${title}: ${p.label}. I partecipanti ricevono l'invito aggiornato.`);
  };

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={CalendarClock} label="Oggi" value={`${today.length} riunioni`} sub={`${today.filter((m) => m.state === "in-corso").length} in corso`} />
        <Kpi
          icon={Clock}
          label="Prossima"
          value={next ? next.time : "Nessuna"}
          sub={next ? `${next.title}, ${next.place}` : "Per oggi non c'è altro"}
        />
        <Kpi
          tone={toMove ? "warn" : "default"}
          icon={CalendarX2}
          label="Da spostare"
          value={toMove}
          sub={toMove ? "Scegli un orario libero" : "Nessun conflitto"}
        />
        <Kpi icon={Video} label="Registrate su Zoom" value={future.filter((m) => m.record).length} sub={`su ${future.length} nei prossimi giorni`} />
      </KpiGrid>

      <Panel title={`Oggi, ${shortDay(TODAY_IT)}`} aside={<span>09:00 – 18:00</span>}>
        <div className="mb-3 rounded-md bg-[var(--jv-inset)] px-3 pb-3 pt-6">
          <div className="relative mx-5 h-9" role="img" aria-label={`Agenda di oggi: ${today.map((m) => `${m.time} ${m.title}`).join(", ")}`}>
            {[9, 12, 15, 18].map((h) => (
              <div key={h} className="absolute inset-y-0" style={{ left: `${((h * 60 - DAY_START) / (DAY_END - DAY_START)) * 100}%` }} aria-hidden>
                <span className="jv-num absolute -top-4 left-0 -translate-x-1/2 text-[12px] text-[var(--jv-text-faint)]">{String(h).padStart(2, "0")}:00</span>
                <span className="block h-full w-px bg-[color-mix(in_oklab,var(--jv-steel)_30%,transparent)]" />
              </div>
            ))}
            {today.map((m) => {
              const start = minutes(m.time);
              return (
                <span
                  key={m.id}
                  title={`${m.time}, ${m.title}, ${STATE[stateOf(m)].label.toLowerCase()}`}
                  className="absolute top-1 h-7 rounded-md border"
                  style={{
                    left: `${((start - DAY_START) / (DAY_END - DAY_START)) * 100}%`,
                    width: `${((DURATION[m.duration] ?? 60) / (DAY_END - DAY_START)) * 100}%`,
                    borderColor: STATE[stateOf(m)].fill,
                    background: `color-mix(in oklab, ${STATE[stateOf(m)].fill} 22%, transparent)`,
                  }}
                />
              );
            })}
            <span className="absolute -inset-y-1 w-px bg-[var(--jv-ink)]" style={{ left: `${((NOW - DAY_START) / (DAY_END - DAY_START)) * 100}%` }} aria-hidden />
          </div>
        </div>

        <FilteredList
          label="Riunioni di oggi"
          items={today}
          getKey={(m) => m.id}
          empty="Nessuna riunione oggi per i perimetri selezionati"
          render={(m) => {
            const st = stateOf(m);
            const meta = STATE[st];
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="jv-num w-11 shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{moved[m.id] ? "—" : m.time}</span>
                <RowText
                  title={m.title}
                  sub={moved[m.id] ? `Spostata: ${moved[m.id]}` : `con ${m.tutor}, ${m.place}, ${m.duration}`}
                />
                <TagChip tags={m.tags} />
                <Status tone={meta.tone}>{meta.label}</Status>
                {st === "da-spostare" && !asking.has(m.id) && <Action onClick={() => ask(m.id)}>Proponi un orario</Action>}
                {st === "da-spostare" && asking.has(m.id) && <Proposals items={MOVE_PROPOSALS} onPick={(p) => move(m.id, m.title, p)} />}
              </Row>
            );
          }}
        />
      </Panel>

      <Panel title="Prossimi giorni" aside={<span>{future.length} riunioni{days.length > 0 && ` fino al ${shortDay(days[days.length - 1])}`}</span>}>
        {days.length === 0 && (
          <p className="jv-label rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
            Nessuna riunione per i perimetri selezionati
          </p>
        )}
        <div className="flex flex-col gap-4">
          {days.map((d) => (
            <div key={d}>
              <h3 className="mb-1.5 flex items-baseline gap-2 text-[14.5px] font-semibold text-[var(--jv-ink)]">
                <span className="first-letter:uppercase">{longDay(d)}</span>
                <span className="jv-label font-normal">{relDays(daysUntil(d))}</span>
              </h3>
              <FilteredList
                label={`Riunioni di ${longDay(d)}`}
                items={future.filter((m) => m.date === d)}
                getKey={(m) => m.id}
                empty=""
                render={(m) => {
                  const done = moved[m.id];
                  const st = FUTURE_STATE[done ? "confermata" : m.state];
                  return (
                    <Row className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="jv-num w-11 shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{m.time}</span>
                        <RowText
                          title={m.title}
                          sub={done ? `Spostata: ${done}` : `con ${m.with}, ${m.place}, ${m.durationMin} min`}
                        />
                        {m.record && (
                          <span className="jv-label flex items-center gap-1">
                            <Video className="h-3 w-3" aria-hidden /> Registrata
                          </span>
                        )}
                        <TagChip tags={m.tags} />
                        <Status tone={st.tone}>{st.label}</Status>
                      </div>
                      <p className="pl-14 text-[14px] leading-relaxed text-[var(--jv-text-dim)]">{m.agenda}</p>
                      <div className="flex flex-wrap items-center gap-2 pl-14">
                        {m.link && (
                          <Action onClick={() => onNavigate(m.link!.id)}>
                            {m.link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </Action>
                        )}
                        {m.state === "da-spostare" && !done && !asking.has(m.id) && <Action onClick={() => ask(m.id)}>Proponi un orario</Action>}
                      </div>
                      {m.state === "da-spostare" && !done && asking.has(m.id) && m.proposals && (
                        <div className="pl-14">
                          <Proposals items={m.proposals} onPick={(p) => move(m.id, m.title, p)} />
                        </div>
                      )}
                    </Row>
                  );
                }}
              />
            </div>
          ))}
        </div>
      </Panel>

      <MeetingNotes />
    </Page>
  );
}
