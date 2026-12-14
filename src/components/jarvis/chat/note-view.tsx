"use client";

import { AnimatePresence, motion } from "motion/react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
import { MapPin, Plus, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fmtDateHuman, fmtRange } from "@/lib/jarvis/chat/time";
import type { Bubble, NoteViewModel } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { postOp, useViewModel } from "./gestionale-client";
import { ViewMessage } from "./view-message";

type NoteBubble = Extract<Bubble, { kind: "meeting-note" }>;

const DAY_START = 8 * 60;
const DAY_END = 19 * 60;
const dayPct = (min: number) => ((Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) / (DAY_END - DAY_START)) * 100;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);

/*
  Vista delle note: giornata del calendario a sinistra (si può cambiare
  riunione), a destra la riunione con le sue note e un campo per aggiungerne.
  La nota appena scritta dalla chat è evidenziata.
*/
export function NoteView({
  bubble,
  onChanged,
  className,
}: {
  bubble: Pick<NoteBubble, "meetingId" | "noteId">;
  onChanged: (patch: { removed: boolean }) => void;
  className?: string;
}) {
  const [meetingId, setMeetingId] = useState(bubble.meetingId);
  const note = meetingId === bubble.meetingId ? `&note=${encodeURIComponent(bubble.noteId)}` : "";
  const { state, reload } = useViewModel<NoteViewModel>(
    `/api/gestionale?kind=meeting-note&id=${encodeURIComponent(meetingId)}${note}`,
  );
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === "loading") return <NoteSkeleton />;
  if (state.status === "missing")
    return (
      <ViewMessage
        title="Riunione non trovata"
        text="Il gestionale non la conosce più: succede dopo un ripristino dei dati demo o un riavvio del server."
      />
    );
  if (state.status === "error")
    return <ViewMessage title="Il gestionale non risponde" text="Chiudi la vista e riprova tra un attimo." />;

  const { meeting, dayMeetings, notes, highlightNoteId } = state.data;

  const add = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    setError(null);
    const res = await postOp({ op: "add-note", meetingId: meeting.id, text: draft });
    setBusy(false);
    if (res.ok) {
      setDraft("");
      reload();
    } else setError(res.error ?? "Non sono riuscito ad aggiungere la nota.");
  };

  const remove = async (noteId: string) => {
    const res = await postOp({ op: "delete-note", noteId });
    if (res.ok) {
      if (noteId === bubble.noteId) onChanged({ removed: true });
      reload();
    } else setError(res.error ?? "Non sono riuscito a eliminare la nota.");
  };

  return (
    <div className={cn("grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]", className)}>
      {/* Giornata */}
      <section aria-label="Giornata">
        <h3 className="jv-label mb-2">Giornata, {fmtDateHuman(meeting.date)}</h3>
        <div className="relative h-[600px]">
          {HOURS.map((h) => (
            <div
              key={h}
              aria-hidden
              className="absolute inset-x-0 flex items-start"
              style={{ top: `${dayPct(h * 60)}%` }}
            >
              <span className="jv-num w-11 -translate-y-1/2 pr-2 text-right text-[10.5px] text-[var(--jv-text-faint)]">
                {String(h).padStart(2, "0")}:00
              </span>
              <span className="h-px flex-1 bg-[var(--jv-border)]" />
            </div>
          ))}
          <div className="absolute inset-y-0 right-3 left-12">
            {dayMeetings.map((mt, i) => {
              const sel = mt.id === meeting.id;
              return (
                <motion.button
                  key={mt.id}
                  type="button"
                  onClick={() => setMeetingId(mt.id)}
                  aria-pressed={sel}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 * i, duration: 0.25 }}
                  className={cn(
                    "absolute inset-x-0 overflow-hidden rounded-lg px-2.5 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                    sel
                      ? "bg-[var(--jv-signal)] text-[var(--jv-on-accent)]"
                      : "bg-[var(--jv-slate)] text-[var(--jv-ink)] hover:bg-[var(--jv-chrome)]",
                  )}
                  style={{
                    top: `calc(${dayPct(mt.start)}% + 1px)`,
                    height: `calc(${dayPct(mt.end) - dayPct(mt.start)}% - 2px)`,
                  }}
                >
                  <span className={cn("flex min-w-0 gap-x-2", mt.end - mt.start > 45 ? "flex-col" : "items-baseline")}>
                    <span className="truncate text-[12px] font-semibold leading-4">{mt.title}</span>
                    <span
                      className={cn(
                        "jv-num shrink-0 text-[10.5px] leading-4",
                        sel ? "text-[var(--jv-on-accent)]/80" : "text-[var(--jv-text-faint)]",
                      )}
                    >
                      {fmtRange(mt.start, mt.end)}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Riunione e note */}
      <section aria-label="Riunione e note" className="space-y-4">
        <div>
          <h3 className="jv-label mb-2">Riunione</h3>
          <div className="rounded-2xl bg-[var(--jv-inset)] p-4">
            <p className="text-[16px] font-semibold text-[var(--jv-ink)]">{meeting.title}</p>
            <p className="jv-num mt-0.5 text-[12.5px] text-[var(--jv-text-dim)]">
              {fmtDateHuman(meeting.date)}, {fmtRange(meeting.start, meeting.end)}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-[var(--jv-text-dim)]">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {meeting.place}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" aria-hidden />
                {meeting.attendees.join(", ")}
              </span>
            </div>
          </div>
        </div>

        <div>
          <h3 className="jv-label mb-2">Note ({notes.length})</h3>
          {notes.length === 0 ? (
            <p className="rounded-2xl bg-[var(--jv-inset)] p-4 text-[13px] text-[var(--jv-text-dim)]">
              Nessuna nota per questa riunione.
            </p>
          ) : (
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {notes.map((n) => {
                  const fresh = n.id === highlightNoteId;
                  return (
                    <motion.li
                      key={n.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      transition={{ duration: 0.22 }}
                      className={cn(
                        "group relative rounded-xl py-3 pr-10 pl-4",
                        fresh ? "bg-[var(--jv-ice-soft)]" : "bg-[var(--jv-inset)]",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-y-2 left-0 w-[3px] rounded-full",
                          fresh ? "bg-[var(--jv-signal)]" : "bg-[var(--jv-chrome)]",
                        )}
                      />
                      {fresh && (
                        <Badge variant="write" className="mb-1">
                          Aggiunta dalla chat
                        </Badge>
                      )}
                      <p className="text-[13.5px] leading-[1.5] text-[var(--jv-ink)]">{n.text}</p>
                      <p className="jv-num mt-1 text-[10.5px] text-[var(--jv-text-faint)]">
                        {n.author}, {format(new Date(n.createdAt), "d MMM, HH:mm", { locale: it })}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(n.id)}
                        aria-label="Elimina la nota"
                        className="absolute top-1.5 right-1.5 size-8 text-[var(--jv-text-faint)] opacity-60 hover:bg-[var(--jv-surface)] hover:text-[var(--jv-amber-ink)] hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <div>
          <label htmlFor="new-note" className="jv-label mb-2 block">
            Aggiungi una nota
          </label>
          <textarea
            id="new-note"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Scrivi la nota, oppure chiedila a Braggio Destro dalla barra in basso"
            className="block w-full resize-none rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] px-3.5 py-2.5 text-[13.5px] leading-[1.5] text-[var(--jv-ink)] outline-none placeholder:text-[var(--jv-text-faint)] focus:border-[var(--jv-cobalt)]/55"
          />
          <div className="mt-2 flex items-center gap-3">
            <Button type="button" size="sm" onClick={add} disabled={busy || !draft.trim()}>
              <Plus aria-hidden />
              Aggiungi nota
            </Button>
            {error && (
              <p role="alert" className="text-[12.5px] text-[var(--jv-amber-ink)]">
                {error}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function NoteSkeleton() {
  return (
    <div className="grid animate-pulse gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]" aria-busy aria-label="Caricamento">
      <div className="h-[600px] rounded-2xl bg-[var(--jv-inset)]" />
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-[var(--jv-inset)]" />
        <div className="h-24 rounded-2xl bg-[var(--jv-inset)]" />
      </div>
    </div>
  );
}
