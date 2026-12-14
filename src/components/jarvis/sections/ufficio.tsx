"use client";

import { CalendarDays, Gauge, GraduationCap, Plus, Video } from "lucide-react";
import { BarSparkline } from "@/components/charts/sparkline";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DAY_RANGE,
  OCCUPANCY_BY_SPACE,
  OCCUPANCY_WEEK,
  OCCUPANCY_WEEK_AVG,
  OFFICE_CONTACTS,
  PAUSE_UNTIL,
  STAFF,
  TUTORS,
} from "@/lib/jarvis/sections/ufficio";
import { fmtMinutes, fmtRange } from "@/lib/jarvis/chat/time";
import type { BookingListItem } from "@/lib/jarvis/chat/types";
import { todayStates, useAgenda, useNowMinutes } from "./use-agenda";
import { shortDay } from "@/lib/jarvis/sections/scenario";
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
  Status,
  TagChip,
  hasActiveTag,
  useNotify,
  type SectionProps,
} from "./ui";
import { DeskBookings } from "./gestionale-panels";

/*
  Ufficio e collaboratori: gli spazi di oggi (le postazioni delle due stanze
  del gestionale, le stesse che si prenotano in chat), i collaboratori con
  le loro lezioni e i contatti di segreteria.
*/

const TABS_LIST = "h-auto w-full flex-wrap justify-start gap-1";
const TAB = "flex-none px-3 py-1.5 text-[14.5px]";

const SPAN = DAY_RANGE.to - DAY_RANGE.from;
const pos = (min: number) => `${(Math.min(Math.max(min, DAY_RANGE.from), DAY_RANGE.to) - DAY_RANGE.from) / SPAN * 100}%`;
type SpaceState = "occupata" | "prenotata" | "libera";

const STATE_LABEL: Record<SpaceState, { label: string; tone: "warn" | "info" | "muted" }> = {
  occupata: { label: "Occupata", tone: "warn" },
  prenotata: { label: "Prenotata", tone: "info" },
  libera: { label: "Libera", tone: "muted" },
};

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--jv-cobalt)_13%,transparent)] font-display text-[13px] font-bold text-[var(--jv-ink)]"
    >
      {initials(name)}
    </span>
  );
}

export const Postazioni = (props: SectionProps) => <Ufficio {...props} view="spazi" />;
export const Collaboratori = (props: SectionProps) => <Ufficio {...props} view="persone" />;

interface Space {
  id: string;
  roomId: string;
  deskId: string;
  label: string;
  slots: BookingListItem[];
}

/** Prima ora intera libera da adesso (o dalle 9) fino alle 19, oppure null. */
function firstFreeHour(slots: BookingListItem[], now: number): number | null {
  for (let h = Math.max(DAY_RANGE.from, Math.ceil(now / 60) * 60); h + 60 <= DAY_RANGE.to; h += 60) {
    if (!slots.some((b) => b.start < h + 60 && h < b.end)) return h;
  }
  return null;
}

export function Ufficio({ tags, view }: SectionProps & { view?: "spazi" | "persone" }) {
  const spaces = view !== "persone";
  const people = view !== "spazi";
  const notify = useNotify();
  const { agenda, status, act } = useAgenda();
  const now = useNowMinutes();

  /* Gli spazi sono condivisi da Genio e LBC: si vedono con uno dei due perimetri attivo. */
  const officeOn = hasActiveTag(["GENIO", "LBC"], tags);
  const stations: Space[] = officeOn
    ? (agenda?.rooms ?? []).flatMap((r) =>
        r.desks.map((d) => ({
          id: `${r.id}-${d.id}`,
          roomId: r.id,
          deskId: d.id,
          label: `${r.name}, ${d.label}`,
          slots: (agenda?.bookings ?? []).filter((b) => b.roomId === r.id && b.deskId === d.id).sort((a, b) => a.start - b.start),
        })),
      )
    : [];
  const stateOf = (s: Space): SpaceState =>
    s.slots.some((b) => b.start <= now && now < b.end) ? "occupata" : s.slots.some((b) => b.start > now) ? "prenotata" : "libera";
  const detailOf = (s: Space): string => {
    const cur = s.slots.find((b) => b.start <= now && now < b.end);
    const next = s.slots.find((b) => b.start > now);
    const who = (b: BookingListItem) => (b.purpose ? `${b.who}, ${b.purpose.toLowerCase()}` : b.who);
    if (cur) return `${who(cur)}, fino alle ${fmtMinutes(cur.end)}`;
    if (next) return `${who(next)}, ${fmtRange(next.start, next.end)}`;
    return "Disponibile per prenotazioni";
  };
  const tutors = TUTORS.filter(() => hasActiveTag(["GENIO"], tags));
  const staff = STAFF.filter(() => hasActiveTag(["GENIO", "LBC"], tags));
  const contacts = OFFICE_CONTACTS.filter((c) => hasActiveTag([c.tag], tags));

  const count = (st: SpaceState) => stations.filter((s) => stateOf(s) === st).length;
  const inUse = count("occupata") + count("prenotata");

  const todayMeetings = (agenda?.meetings ?? []).filter((m) => m.date === agenda?.today);
  const meetingStates = todayStates(todayMeetings, now);
  const live = todayMeetings.filter((m) => meetingStates.get(m.id) === "in-corso").length;
  const toMove = todayMeetings.filter((m) => m.state === "da-spostare").length;

  const book = async (s: Space, start: number) => {
    if (!agenda) return;
    const res = await act({ op: "book-desk", roomId: s.roomId, deskId: s.deskId, date: agenda.today, start, end: start + 60 });
    if (res.ok) notify(`${s.label} prenotata`, `Oggi ${fmtRange(start, start + 60)}. La trovi anche nella chat, area Collaboratori.`);
    else notify("Prenotazione non riuscita", res.error ?? "Il gestionale non risponde.");
  };

  return (
    <Page>
      <KpiGrid>
        {spaces && (
          <>
        <Kpi
          icon={Gauge}
          label="Spazi in uso o prenotati"
          value={`${inUse} su ${stations.length}`}
          sub={`${count("occupata")} occupati, ${count("prenotata")} prenotati, ${count("libera")} liberi`}
        />
        <Kpi icon={CalendarDays} label="Occupazione settimana" value={`${OCCUPANCY_WEEK_AVG}%`} sub="Ore prenotate su ore disponibili" />
          </>
        )}
        {people && (
          <>
        <Kpi icon={GraduationCap} label="Tutor attivi" value={`${TUTORS.filter((t) => t.status === "attivo").length} su ${TUTORS.length}`} sub={`${TUTORS.filter((t) => t.status === "pausa").length} in pausa fino al ${shortDay(PAUSE_UNTIL)}`} />
        <Kpi icon={Video} label="Riunioni oggi" value={agenda ? todayMeetings.length : "—"} sub={`${live} in corso, ${toMove} da spostare`} />
          </>
        )}
      </KpiGrid>

      <Tabs defaultValue={spaces ? "spazi" : "collaboratori"}>
        <TabsList className={TABS_LIST} aria-label="Sezioni di Ufficio e collaboratori">
          {spaces && <TabsTrigger className={TAB} value="spazi">Spazi di oggi</TabsTrigger>}
          {spaces && <TabsTrigger className={TAB} value="postazioni">Prenotazioni</TabsTrigger>}
          {people && <TabsTrigger className={TAB} value="collaboratori">Collaboratori ({tutors.length + staff.length})</TabsTrigger>}
          {people && <TabsTrigger className={TAB} value="contatti">Contatti ({contacts.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="spazi" className="mt-4 flex flex-col gap-6">
          <Panel
            title="Postazioni"
            aside={
              <>
                <span>09:00 – 19:00</span>
                <span>la linea verticale è l&apos;ora attuale, {fmtMinutes(now)}</span>
              </>
            }
          >
            <FilteredList
              label="Stato degli spazi"
              from="y"
              className="@xl:grid-cols-2"
              items={stations}
              getKey={(s) => s.id}
              empty={!agenda && officeOn ? (status === "loading" ? "Carico le postazioni…" : "Il gestionale non risponde.") : "Nessuno spazio per i perimetri selezionati"}
              render={(s) => {
                const st = stateOf(s);
                const meta = STATE_LABEL[st];
                const slots = s.slots;
                const free = firstFreeHour(slots, now);
                return (
                  <Row className="flex h-full flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-[14.5px] font-semibold text-[var(--jv-ink)]">{s.label}</span>
                      <Status tone={meta.tone}>{meta.label}</Status>
                    </div>
                    <p className="text-[14px] leading-snug text-[var(--jv-text-dim)]">
                      {detailOf(s)}
                    </p>
                    <div
                      role="img"
                      aria-label={
                        slots.length
                          ? `${s.label}: ${slots.map((x) => `${fmtRange(x.start, x.end)} ${x.purpose ?? x.who}`).join("; ")}`
                          : `${s.label}: libera tutto il giorno`
                      }
                      className="relative mt-1 h-2.5 rounded-full bg-[color-mix(in_oklab,var(--jv-steel)_22%,transparent)]"
                    >
                      {slots.map((x) => (
                        <span
                          key={x.id}
                          title={`${fmtRange(x.start, x.end)}, ${x.purpose ?? x.who}`}
                          className="absolute top-0 h-full rounded-full"
                          style={{
                            left: pos(x.start),
                            width: `calc(${pos(x.end)} - ${pos(x.start)})`,
                            background: x.start <= now && now < x.end ? "var(--jv-amber)" : "var(--jv-cobalt-bright)",
                          }}
                        />
                      ))}
                      {now >= DAY_RANGE.from && now <= DAY_RANGE.to && (
                        <span className="absolute -top-1 h-4.5 w-px bg-[var(--jv-ink)]" style={{ left: pos(now) }} />
                      )}
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-0.5">
                      <span className="jv-label jv-num">Occupazione settimana {OCCUPANCY_BY_SPACE[s.deskId] ?? "—"}%</span>
                      <TagChip tags={["GENIO", "LBC"]} />
                    </div>
                    {free !== null && (
                      <div>
                        <Action aria-label={`Prenota ${s.label} oggi dalle ${fmtMinutes(free)}`} onClick={() => void book(s, free)}>
                          <Plus className="h-3.5 w-3.5" aria-hidden /> Prenota alle {fmtMinutes(free)}
                        </Action>
                      </div>
                    )}
                  </Row>
                );
              }}
            />
          </Panel>

          <Panel title="Occupazione della settimana" aside={<span className="jv-num">media {OCCUPANCY_WEEK_AVG}%</span>}>
            <BarSparkline
              data={OCCUPANCY_WEEK}
              dataKey="pct"
              height={72}
              barGap={8}
              barRadius={3}
              yDomain={[0, 100]}
              aria-label={`Occupazione per giorno: ${OCCUPANCY_WEEK.map((d) => `${d.day} ${d.pct}%`).join(", ")}`}
            />
            <div className="jv-label jv-num mt-1.5 grid grid-cols-5 text-center">
              {OCCUPANCY_WEEK.map((d) => (
                <span key={d.day}>
                  {d.day} {d.pct}%
                </span>
              ))}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="postazioni" className="mt-4">
          <DeskBookings />
        </TabsContent>

        <TabsContent value="collaboratori" className="mt-4 flex flex-col gap-6">
          <Panel title="Tutor" aside={<span>eventi nel mese, prossima lezione</span>}>
            <FilteredList
              label="Tutor"
              items={tutors}
              getKey={(t) => t.id}
              empty="Il perimetro Genio non è selezionato"
              render={(t) => (
                <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Avatar name={t.name} />
                  <RowText title={t.name} sub={`${t.subject}. ${t.next}`} />
                  {t.status === "attivo" ? (
                    <span className="flex w-24 shrink-0 flex-col gap-1">
                      <span className="jv-num text-right text-[14px] text-[var(--jv-ink)]">{t.events} eventi</span>
                      <Bar value={t.events} max={32} tone="bright" label={`${t.name}: ${t.events} eventi nel mese`} />
                    </span>
                  ) : (
                    <Status tone="muted">In pausa</Status>
                  )}
                </Row>
              )}
            />
          </Panel>
          <Panel title="Collaboratori">
            <FilteredList
              label="Collaboratori"
              items={staff}
              getKey={(m) => m.id}
              empty="Nessun collaboratore per i perimetri selezionati"
              render={(m) => (
                <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Avatar name={m.name} />
                  <RowText title={m.name} sub={`${m.role}. ${m.note}`} />
                </Row>
              )}
            />
          </Panel>
        </TabsContent>

        <TabsContent value="contatti" className="mt-4">
          <Panel
            title="Contatti di segreteria"
            aside={
              <Action onClick={() => notify("Nuovo contatto", "Nome, tipo, riferimenti e perimetro. Le interazioni si registrano da qui.")}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> Nuovo contatto
              </Action>
            }
          >
            <FilteredList
              label="Contatti"
              items={contacts}
              getKey={(c) => c.id}
              empty="Nessun contatto per i perimetri selezionati"
              render={(c) => (
                <Row className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Avatar name={c.name} />
                  <RowText title={c.name} sub={`${c.note}. ${c.last}`} />
                  <Status tone="muted">{c.kind}</Status>
                  <TagChip tags={[c.tag]} />
                </Row>
              )}
            />
          </Panel>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
