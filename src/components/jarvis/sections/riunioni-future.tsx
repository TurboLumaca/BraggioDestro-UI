"use client";

import { useState } from "react";
import { ArrowRight, CalendarClock, CalendarX2, Clock, Video } from "lucide-react";
import { fmtDateHuman, fmtMinutes, fmtRange } from "@/lib/jarvis/chat/time";
import type { MeetingListItem, MoveSlot } from "@/lib/jarvis/chat/types";
import { TODAY_IT, shortDay } from "@/lib/jarvis/sections/scenario";
import { slotLabel, todayStates, useAgenda, useNowMinutes, withWhom, type TodayState } from "./use-agenda";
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
  da risolvere, poi i prossimi giorni raggruppati per data. Le riunioni sono
  quelle del gestionale: spostarne una qui la sposta anche in chat.
*/

const DAY_START = 9 * 60;
const DAY_END = 18 * 60;
const at = (min: number) => `${((Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) / (DAY_END - DAY_START)) * 100}%`;

const STATE: Record<TodayState, { label: string; tone: StatusTone; fill: string }> = {
  "in-corso": { label: "In corso", tone: "live", fill: "var(--jv-amber)" },
  prossima: { label: "Prossima", tone: "info", fill: "var(--jv-cobalt-bright)" },
  confermata: { label: "Confermata", tone: "muted", fill: "var(--jv-steel)" },
  conclusa: { label: "Conclusa", tone: "muted", fill: "var(--jv-steel)" },
  "in-attesa": { label: "In attesa di conferma", tone: "info", fill: "var(--jv-cobalt-bright)" },
  "da-spostare": { label: "Da spostare", tone: "warn", fill: "var(--jv-amber-ink)" },
};

const tagsOf = (m: MeetingListItem) => m.tags ?? ["GENIO"];
const movedNote = (m: MeetingListItem) =>
  m.movedFrom ? ` Spostata da ${fmtDateHuman(m.movedFrom.date)} ${fmtMinutes(m.movedFrom.start)}.` : "";

function Proposals({ items, onPick }: { items: MoveSlot[]; onPick: (p: MoveSlot) => void }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2 pt-1" role="group" aria-label="Orari proposti">
      <span className="jv-label">Orari liberi:</span>
      {items.map((p) => (
        <Action key={`${p.date}-${p.start}`} onClick={() => onPick(p)} title={p.note}>
          {slotLabel(p)}
        </Action>
      ))}
    </div>
  );
}

export function RiunioniFuture({ tags, onNavigate }: SectionProps) {
  const notify = useNotify();
  const { agenda, status, act } = useAgenda();
  const now = useNowMinutes();
  const [asking, setAsking] = useState<ReadonlySet<string>>(new Set());

  const all = (agenda?.meetings ?? []).filter((m) => hasActiveTag(tagsOf(m), tags));
  const today = all.filter((m) => m.date === agenda?.today);
  const future = all.filter((m) => m.date !== agenda?.today);
  const states = todayStates(today, now);
  const toMove = all.filter((m) => m.state === "da-spostare").length;
  const next = today.find((m) => states.get(m.id) === "prossima");
  const days = Array.from(new Set(future.map((m) => m.date)));

  const ask = (id: string) => setAsking((s) => new Set(s).add(id));
  const move = async (m: MeetingListItem, p: MoveSlot) => {
    const res = await act({ op: "move-meeting", meetingId: m.id, date: p.date, start: p.start, place: p.place });
    if (res.ok) notify("Riunione spostata", `${m.title}: ${slotLabel(p)}. I partecipanti ricevono l'invito aggiornato.`);
    else notify("Non è stato possibile spostarla", res.error ?? "Il gestionale non risponde.");
  };

  if (!agenda)
    return (
      <Page>
        <p className="jv-label rounded-lg bg-[var(--jv-inset)] px-3 py-4 text-center">
          {status === "loading" ? "Carico le riunioni…" : "Il gestionale non risponde."}
        </p>
      </Page>
    );

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={CalendarClock} label="Oggi" value={`${today.length} riunioni`} sub={`${today.filter((m) => states.get(m.id) === "in-corso").length} in corso`} />
        <Kpi
          icon={Clock}
          label="Prossima"
          value={next ? fmtMinutes(next.start) : "Nessuna"}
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
          <div className="relative mx-5 h-9" role="img" aria-label={`Agenda di oggi: ${today.map((m) => `${fmtMinutes(m.start)} ${m.title}`).join(", ")}`}>
            {[9, 12, 15, 18].map((h) => (
              <div key={h} className="absolute inset-y-0" style={{ left: at(h * 60) }} aria-hidden>
                <span className="jv-num absolute -top-4 left-0 -translate-x-1/2 text-[12px] text-[var(--jv-text-faint)]">{String(h).padStart(2, "0")}:00</span>
                <span className="block h-full w-px bg-[color-mix(in_oklab,var(--jv-steel)_30%,transparent)]" />
              </div>
            ))}
            {today.map((m) => {
              const meta = STATE[states.get(m.id) ?? "confermata"];
              return (
                <span
                  key={m.id}
                  title={`${fmtMinutes(m.start)}, ${m.title}, ${meta.label.toLowerCase()}`}
                  className="absolute top-1 h-7 rounded-md border"
                  style={{
                    left: at(m.start),
                    width: `calc(${at(m.end)} - ${at(m.start)})`,
                    borderColor: meta.fill,
                    background: `color-mix(in oklab, ${meta.fill} 22%, transparent)`,
                  }}
                />
              );
            })}
            {now >= DAY_START && now <= DAY_END && (
              <span className="absolute -inset-y-1 w-px bg-[var(--jv-ink)]" style={{ left: at(now) }} aria-hidden />
            )}
          </div>
        </div>

        <FilteredList
          label="Riunioni di oggi"
          items={today}
          getKey={(m) => m.id}
          empty="Nessuna riunione oggi per i perimetri selezionati"
          render={(m) => {
            const st = states.get(m.id) ?? "confermata";
            const meta = STATE[st];
            return (
              <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="jv-num w-11 shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtMinutes(m.start)}</span>
                <RowText title={m.title} sub={`con ${withWhom(m)}, ${m.place}, ${m.end - m.start} min.${movedNote(m)}`} />
                <TagChip tags={tagsOf(m)} />
                <Status tone={meta.tone}>{meta.label}</Status>
                {st === "da-spostare" && !asking.has(m.id) && m.proposals && <Action onClick={() => ask(m.id)}>Proponi un orario</Action>}
                {st === "da-spostare" && asking.has(m.id) && m.proposals && <Proposals items={m.proposals} onPick={(p) => void move(m, p)} />}
              </Row>
            );
          }}
        />
      </Panel>

      <Panel title="Prossimi giorni" aside={<span>{future.length} riunioni{days.length > 0 && ` fino al ${days[days.length - 1].slice(8, 10)}/${days[days.length - 1].slice(5, 7)}`}</span>}>
        {days.length === 0 && (
          <p className="jv-label rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
            Nessuna riunione per i perimetri selezionati
          </p>
        )}
        <div className="flex flex-col gap-4">
          {days.map((d) => (
            <div key={d}>
              <h3 className="mb-1.5 flex items-baseline gap-2 text-[14.5px] font-semibold text-[var(--jv-ink)]">
                <span className="first-letter:uppercase">{fmtDateHuman(d)}</span>
              </h3>
              <FilteredList
                label={`Riunioni di ${fmtDateHuman(d)}`}
                items={future.filter((m) => m.date === d)}
                getKey={(m) => m.id}
                empty=""
                render={(m) => {
                  const st = STATE[m.state ?? "confermata"];
                  return (
                    <Row className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="jv-num w-11 shrink-0 text-[15px] font-semibold text-[var(--jv-ink)]">{fmtMinutes(m.start)}</span>
                        <RowText title={m.title} sub={`con ${withWhom(m)}, ${m.place}, ${fmtRange(m.start, m.end)}.${movedNote(m)}`} />
                        {m.record && (
                          <span className="jv-label flex items-center gap-1">
                            <Video className="h-3 w-3" aria-hidden /> Registrata
                          </span>
                        )}
                        <TagChip tags={tagsOf(m)} />
                        <Status tone={st.tone}>{st.label}</Status>
                      </div>
                      {m.agenda && <p className="pl-14 text-[14px] leading-relaxed text-[var(--jv-text-dim)]">{m.agenda}</p>}
                      <div className="flex flex-wrap items-center gap-2 pl-14">
                        {m.link && (
                          <Action onClick={() => onNavigate(m.link!.id)}>
                            {m.link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </Action>
                        )}
                        {m.state === "da-spostare" && m.proposals && !asking.has(m.id) && <Action onClick={() => ask(m.id)}>Proponi un orario</Action>}
                      </div>
                      {m.state === "da-spostare" && asking.has(m.id) && m.proposals && (
                        <div className="pl-14">
                          <Proposals items={m.proposals} onPick={(p) => void move(m, p)} />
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
