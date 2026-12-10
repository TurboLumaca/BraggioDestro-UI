"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardList, FileText, Hourglass, ListChecks } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { MEETING_NOTES, type MeetingNote, type NoteAction } from "@/lib/jarvis/sections/riunioni";
import { daysUntil, relDays } from "@/lib/jarvis/sections/scenario";
import { cn } from "@/lib/utils";
import {
  Action,
  Bar,
  FilteredList,
  Kpi,
  KpiGrid,
  Page,
  Panel,
  Status,
  TagChip,
  hasActiveTag,
  useNotify,
  type SectionProps,
} from "./ui";

/*
  Note sulle riunioni: per ogni registrazione il riepilogo in quattro parti
  (punti chiave, decisioni, azioni, feedback sul tutor, RF-2.3.3). Se la
  trascrizione non è finita, la scheda dice a che punto è. Le azioni si
  spuntano da qui o dall'elenco generale: lo stato è lo stesso.
*/

const PENDING_LABEL: Record<Exclude<MeetingNote["status"], "pronta">, string> = {
  trascrizione: "Trascrizione in corso",
  catalogazione: "Catalogazione AI",
  coda: "In coda",
};

function ActionItem({ a, done, onToggle, from }: { a: NoteAction; done: boolean; onToggle: (v: boolean) => void; from?: string }) {
  const id = `na-${a.id}`;
  const d = daysUntil(a.due);
  return (
    <div className="flex items-start gap-2.5 py-1">
      <Checkbox id={id} checked={done} onCheckedChange={(v) => onToggle(v === true)} className="mt-0.5" />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-[12.5px] leading-snug">
        <span className={cn("block text-[var(--jv-ink)]", done && "text-[var(--jv-text-faint)] line-through")}>{a.text}</span>
        <span className="jv-label mt-0.5 block">
          {a.owner}, entro il {a.due}
          {!done && d >= 0 ? `, ${relDays(d)}` : ""}
          {from ? `, da ${from}` : ""}
        </span>
      </label>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 text-[12px] font-semibold text-[var(--jv-ink)]">{title}</h4>
      {children}
    </div>
  );
}

export function RiunioniNote({ tags, onNavigate }: SectionProps) {
  const notify = useNotify();
  const notes = MEETING_NOTES.filter((n) => hasActiveTag(n.tags, tags));
  const [selected, setSelected] = useState(MEETING_NOTES[0].id);
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(MEETING_NOTES.flatMap((n) => (n.actions ?? []).map((a) => [a.id, a.done]))),
  );
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set());

  const current = notes.find((n) => n.id === selected) ?? notes[0];
  const ready = notes.filter((n) => n.status === "pronta");
  const pending = notes.filter((n) => n.status !== "pronta");
  const allActions = ready.flatMap((n) => (n.actions ?? []).map((a) => ({ ...a, from: n.title })));
  const open = allActions.filter((a) => !done[a.id]);
  const sorted = [...allActions].sort(
    (a, b) => Number(!!done[a.id]) - Number(!!done[b.id]) || daysUntil(a.due) - daysUntil(b.due),
  );
  const soon = open.filter((a) => daysUntil(a.due) <= 7).length;

  const toggle = (id: string, v: boolean) => setDone((s) => ({ ...s, [id]: v }));

  return (
    <Page>
      <KpiGrid>
        <Kpi icon={FileText} label="Note pronte" value={ready.length} sub="Riepilogo in quattro parti" />
        <Kpi icon={Hourglass} label="In elaborazione" value={pending.length} sub="Trascrizione o catalogazione" />
        <Kpi icon={ListChecks} label="Azioni aperte" value={open.length} sub={`${soon} entro 7 giorni`} tone={soon ? "warn" : "default"} />
        <Kpi icon={ClipboardList} label="Ultima nota" value={ready[0]?.date.slice(0, 5) ?? "—"} sub={ready[0]?.title} />
      </KpiGrid>

      <Panel title="Azioni da fare" aside={<span>da tutte le riunioni, per scadenza</span>}>
        <div className="rounded-md bg-[var(--jv-inset)] px-3 py-2">
          {sorted.length === 0 ? (
            <p className="jv-label py-1">Nessuna azione per i perimetri selezionati.</p>
          ) : (
            sorted.map((a) => <ActionItem key={a.id} a={a} done={!!done[a.id]} onToggle={(v) => toggle(a.id, v)} from={a.from} />)
          )}
        </div>
      </Panel>

      <Panel title="Riunioni" aside={<span>scegli una riunione per leggerne le note</span>}>
        {notes.length === 0 ? (
          <p className="jv-label rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
            Nessuna riunione per i perimetri selezionati
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
            <ul aria-label="Riunioni con note" className="flex gap-2 overflow-x-auto p-1 pb-2 @2xl:grid @2xl:content-start @2xl:gap-1.5 @2xl:overflow-visible @2xl:p-0">
              {notes.map((n) => {
                const isCurrent = current?.id === n.id;
                return (
                  <li key={n.id} className="w-44 shrink-0 @2xl:w-auto">
                    <button
                      type="button"
                      aria-current={isCurrent ? "true" : undefined}
                      onClick={() => setSelected(n.id)}
                      className={cn(
                        "flex h-full w-full flex-col items-start gap-1 rounded-md px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                        isCurrent
                          ? "neu-inset bg-[color-mix(in_oklab,var(--jv-cobalt)_10%,var(--jv-inset))] ring-1 ring-[var(--jv-cobalt)]/40"
                          : "neu-raised bg-[var(--jv-inset)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_6%,var(--jv-inset))]",
                      )}
                    >
                      <span className="text-[12.5px] font-medium leading-snug text-[var(--jv-ink)]">{n.title}</span>
                      <span className="jv-label jv-num">
                        {n.date}, {n.duration}
                      </span>
                      <span className="mt-0.5">
                        {n.status === "pronta" ? (
                          <Status tone="done">Note pronte</Status>
                        ) : (
                          <Status tone="info">{PENDING_LABEL[n.status]}</Status>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {current && (
              <article aria-label={`Note: ${current.title}`} className="min-w-0 rounded-md bg-[var(--jv-inset)] p-4">
                <header className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-semibold leading-snug text-[var(--jv-ink)]">{current.title}</h3>
                    <p className="jv-label jv-num mt-0.5">
                      {current.date}, {current.duration}
                    </p>
                    <p className="jv-label mt-0.5">{current.people}</p>
                  </div>
                  <TagChip tags={current.tags} />
                </header>

                {current.status === "pronta" ? (
                  <div className="flex flex-col gap-4">
                    <Block title="Punti chiave">
                      <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-[var(--jv-text-dim)] marker:text-[var(--jv-steel)]">
                        {current.summary?.map((s) => <li key={s}>{s}</li>)}
                      </ul>
                    </Block>
                    <Block title="Decisioni">
                      <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-[var(--jv-ink)] marker:text-[var(--jv-cobalt)]">
                        {current.decisions?.map((s) => <li key={s}>{s}</li>)}
                      </ul>
                    </Block>
                    <Block title="Azioni">
                      {current.actions?.map((a) => (
                        <ActionItem key={a.id} a={a} done={!!done[a.id]} onToggle={(v) => toggle(a.id, v)} />
                      ))}
                    </Block>
                    {current.feedback && (
                      <Block title="Feedback sul tutor">
                        <p className="text-[12.5px] leading-relaxed text-[var(--jv-text-dim)]">{current.feedback}</p>
                      </Block>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {reviewed.has(current.id) ? (
                        <Status tone="done">Rivista da te</Status>
                      ) : (
                        <Action
                          primary
                          onClick={() => {
                            setReviewed((r) => new Set(r).add(current.id));
                            notify("Note segnate come riviste", "Le sezioni restano modificabili.");
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Segna come rivista
                        </Action>
                      )}
                      <Action onClick={() => onNavigate("archivio-video")}>Guarda la registrazione</Action>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <p className="text-[12.5px] leading-relaxed text-[var(--jv-text-dim)]">
                      {current.status === "coda"
                        ? "La registrazione è sul NAS e aspetta la GPU. Le note compaiono quando la trascrizione è finita."
                        : current.status === "trascrizione"
                          ? "La trascrizione gira in locale sul NAS. Finita quella, l'AI prepara il riepilogo."
                          : "La trascrizione c'è, l'AI sta preparando il riepilogo."}
                    </p>
                    {current.status !== "coda" && (
                      <div>
                        <p className="jv-label jv-num mb-1">
                          {PENDING_LABEL[current.status]}, {current.progress}%
                        </p>
                        <Bar value={current.progress ?? 0} label={`${current.title}: ${PENDING_LABEL[current.status]} al ${current.progress}%`} />
                      </div>
                    )}
                    <div>
                      <Action onClick={() => onNavigate("archivio-video")}>Vedi nell&apos;archivio video</Action>
                    </div>
                  </div>
                )}
              </article>
            )}
          </div>
        )}
      </Panel>
    </Page>
  );
}
