"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtDateHuman, fmtRange, overlaps } from "@/lib/jarvis/chat/time";
import type { Bubble, BookingViewModel } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { AXIS_END, AXIS_START, axisPct } from "./bubble-card";
import { postOp, useViewModel } from "./gestionale-client";
import { ViewMessage } from "./view-message";

type BookingBubble = Extract<Bubble, { kind: "booking" }>;

const HOURS = Array.from({ length: (AXIS_END - AXIS_START) / 60 + 1 }, (_, i) => AXIS_START / 60 + i);

/*
  Vista della prenotazione: piantina della stanza (chi occupa che cosa nella
  fascia chiesta), linee del tempo di tutte le postazioni e scheda con
  l'azione di annullamento. Legge da GET /api/gestionale.
*/
export function BookingView({
  bubble,
  onChanged,
  className,
}: {
  bubble: Pick<BookingBubble, "bookingId">;
  onChanged: (patch: { cancelled: boolean }) => void;
  className?: string;
}) {
  const { state, reload } = useViewModel<BookingViewModel>(
    `/api/gestionale?kind=booking&id=${encodeURIComponent(bubble.bookingId)}`,
  );
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === "loading") return <BookingSkeleton />;
  if (state.status === "missing")
    return (
      <ViewMessage
        title="Prenotazione non trovata"
        text="Il gestionale non la conosce più: succede dopo un ripristino dei dati demo o un riavvio del server."
      />
    );
  if (state.status === "error")
    return <ViewMessage title="Il gestionale non risponde" text="Chiudi la vista e riprova tra un attimo." />;

  const { booking, room, dayBookings } = state.data;
  const cancelled = booking.status === "annullata";
  const others = dayBookings.filter((b) => b.id !== booking.id);
  const busyDesks = new Set(
    others.filter((b) => overlaps(b.start, b.end, booking.start, booking.end)).map((b) => b.deskId),
  );
  const bookedDesk = room.desks.find((d) => d.id === booking.deskId);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const res = await postOp({ op: "cancel-booking", bookingId: booking.id });
    setBusy(false);
    if (res.ok) {
      setConfirming(false);
      onChanged({ cancelled: true });
      reload();
    } else {
      setError(res.error ?? "Non sono riuscito ad annullare.");
    }
  };

  return (
    <div className={cn("@container", className)}>
     <div className="grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="space-y-5">
        {/* Piantina */}
        <section aria-label={`Piantina, ${room.name}`}>
          <h3 className="jv-label mb-2">Piantina, {room.name}</h3>
          <div className="relative mx-auto aspect-[4/3] w-full max-w-[400px] overflow-hidden rounded-2xl bg-[var(--jv-inset)]">
            <div className="absolute inset-3 rounded-xl border border-dashed border-[var(--jv-chrome)]" aria-hidden />
            {room.desks.map((d) => {
              const mine = d.id === booking.deskId;
              const taken = busyDesks.has(d.id);
              return (
                <div
                  key={d.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${d.x}%`, top: `${d.y}%` }}
                >
                  {mine && !cancelled && (
                    <motion.span
                      aria-hidden
                      className="absolute -inset-1.5 rounded-2xl border-2 border-[var(--jv-signal)]"
                      animate={{ opacity: [0.7, 0, 0.7], scale: [1, 1.05, 1] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                    />
                  )}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 360, damping: 26, delay: 0.05 }}
                    className={cn(
                      "relative flex h-12 w-[68px] flex-col items-center justify-center rounded-xl text-center",
                      mine && !cancelled && "bg-[var(--jv-signal)] text-[var(--jv-on-accent)]",
                      mine && cancelled && "border border-dashed border-[var(--jv-steel)] bg-[var(--jv-surface)] text-[var(--jv-text-faint)]",
                      !mine && taken && "bg-[var(--jv-steel)]/30 text-[var(--jv-text-dim)]",
                      !mine && !taken && "bg-[var(--jv-surface)] text-[var(--jv-ink)]",
                    )}
                    title={mine ? "Postazione prenotata" : taken ? "Occupata nella fascia" : "Libera nella fascia"}
                  >
                    <span className="jv-num text-[14px] font-semibold">{d.label}</span>
                    <span className="text-[10px] leading-none opacity-80">
                      {mine ? (cancelled ? "annullata" : "prenotata") : taken ? "occupata" : "libera"}
                    </span>
                  </motion.div>
                </div>
              );
            })}
          </div>
          <p className="jv-label mt-2">
            Stato nella fascia {fmtRange(booking.start, booking.end)}, {fmtDateHuman(booking.date)}
          </p>
        </section>

        {/* Scheda */}
        <section aria-label="Dettagli">
          <h3 className="jv-label mb-2">Dettagli</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl bg-[var(--jv-inset)] p-4 text-[13px]">
            <Field label="Stanza" value={room.name} />
            <Field label="Postazione" value={bookedDesk?.label ?? booking.deskId} num />
            <Field label="Data" value={fmtDateHuman(booking.date)} />
            <Field label="Orario" value={fmtRange(booking.start, booking.end)} num />
            <Field label="Prenotata da" value={booking.who} />
            <Field label="Stato" value={cancelled ? "Annullata" : "Confermata"} strong={!cancelled} />
          </dl>

          {cancelled ? (
            <p className="mt-3 flex items-center gap-2 text-[12.5px] text-[var(--jv-text-dim)]">
              <Ban className="h-4 w-4" aria-hidden />
              La postazione è tornata libera.
            </p>
          ) : confirming ? (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Conferma annullamento">
              <span className="text-[13px] text-[var(--jv-ink)]">La postazione tornerà libera.</span>
              <Button type="button" size="sm" onClick={cancel} disabled={busy}>
                {busy ? "Annullo…" : "Annulla prenotazione"}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Tieni la prenotazione
              </Button>
            </div>
          ) : (
            <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setConfirming(true)}>
              <Ban aria-hidden />
              Annulla prenotazione
            </Button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-[12.5px] text-[var(--jv-amber-ink)]">
              {error}
            </p>
          )}
        </section>
      </div>

      {/* Linee del tempo di tutte le postazioni */}
      <section aria-label="Occupazione della giornata">
        <h3 className="jv-label mb-2">
          Occupazione di {room.name}, {fmtDateHuman(booking.date)}
        </h3>
        <div>
          <div className="relative ml-11 h-5">
            {HOURS.filter((h) => h % 2 === 1).map((h) => (
              <span
                key={h}
                className="jv-num absolute -translate-x-1/2 text-[10.5px] text-[var(--jv-text-faint)]"
                style={{ left: `${axisPct(h * 60)}%` }}
              >
                {String(h).padStart(2, "0")}
              </span>
            ))}
          </div>
          <div className="space-y-2.5">
            {room.desks.map((d, row) => {
              const mine = d.id === booking.deskId;
              return (
                <div key={d.id} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "jv-num w-9 shrink-0 text-right text-[12px]",
                      mine ? "font-semibold text-[var(--jv-signal)]" : "text-[var(--jv-text-dim)]",
                    )}
                  >
                    {d.label}
                  </span>
                  <div className="relative h-9 flex-1 rounded-lg bg-[var(--jv-inset)]">
                    {HOURS.map((h) => (
                      <span
                        key={h}
                        aria-hidden
                        className="absolute inset-y-0 w-px bg-[var(--jv-border)]"
                        style={{ left: `${axisPct(h * 60)}%` }}
                      />
                    ))}
                    {others
                      .filter((b) => b.deskId === d.id)
                      .map((b) => (
                        <Bar key={b.id} start={b.start} end={b.end} label={b.who} row={row} tone="other" />
                      ))}
                    {mine && (
                      <Bar
                        start={booking.start}
                        end={booking.end}
                        label={booking.who.split(" ")[0]}
                        row={row}
                        tone={cancelled ? "cancelled" : "mine"}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="jv-label mt-4 flex flex-wrap gap-x-4 gap-y-1">
            <Legend className="bg-[var(--jv-signal)]">Prenotata ora</Legend>
            <Legend className="bg-[var(--jv-steel)]/60">Altre prenotazioni</Legend>
            <Legend className="bg-[var(--jv-inset)] ring-1 ring-[var(--jv-chrome)]">Libero</Legend>
          </div>
        </div>
      </section>
     </div>
    </div>
  );
}

function Field({ label, value, num, strong }: { label: string; value: string; num?: boolean; strong?: boolean }) {
  return (
    <div>
      <dt className="jv-label">{label}</dt>
      <dd className={cn("mt-0.5 text-[var(--jv-ink)]", num && "jv-num", strong && "font-semibold text-[var(--luce-ok,var(--jv-cobalt))]")}>
        {value}
      </dd>
    </div>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2.5 w-4 rounded-sm", className)} aria-hidden />
      {children}
    </span>
  );
}

function Bar({
  start,
  end,
  label,
  row,
  tone,
}: {
  start: number;
  end: number;
  label: string;
  row: number;
  tone: "mine" | "other" | "cancelled";
}) {
  return (
    <motion.span
      initial={{ scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.08 + row * 0.07 }}
      title={`${label}, ${fmtRange(start, end)}`}
      className={cn(
        "absolute inset-y-1 flex origin-left items-center overflow-hidden rounded-md px-2 text-[11px] font-medium",
        tone === "mine" && "bg-[var(--jv-signal)] text-[var(--jv-on-accent)] shadow-[0_0_0_2px_var(--jv-surface),0_0_0_3px_var(--jv-signal)]",
        tone === "other" && "bg-[var(--jv-steel)]/55 text-[var(--jv-graphite)]",
        tone === "cancelled" && "border border-dashed border-[var(--jv-steel)] bg-transparent text-[var(--jv-text-faint)] line-through",
      )}
      style={{ left: `${axisPct(start)}%`, width: `${axisPct(end) - axisPct(start)}%` }}
    >
      <span className="truncate">{label}</span>
    </motion.span>
  );
}

function BookingSkeleton() {
  return (
    <div className="grid animate-pulse gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" aria-busy aria-label="Caricamento">
      <div className="space-y-5">
        <div className="aspect-[4/3] rounded-2xl bg-[var(--jv-inset)]" />
        <div className="h-32 rounded-2xl bg-[var(--jv-inset)]" />
      </div>
      <div className="h-72 rounded-2xl bg-[var(--jv-inset)]" />
    </div>
  );
}
