"use client";

import { motion } from "motion/react";
import { Maximize2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { fmtDateHuman, fmtRange } from "@/lib/jarvis/chat/time";
import type { Bubble } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { Floating3D } from "./floating-3d";

/* Asse orario delle mini-linee del tempo: 07:00–20:00. */
export const AXIS_START = 7 * 60;
export const AXIS_END = 20 * 60;
export const axisPct = (min: number) =>
  ((Math.min(Math.max(min, AXIS_START), AXIS_END) - AXIS_START) / (AXIS_END - AXIS_START)) * 100;

export function bubbleHeading(b: Bubble): { kind: string; title: string; meta: string } {
  if (b.kind === "booking") {
    const p = b.preview;
    return {
      kind: "Prenotazione postazione",
      title: `Postazione ${p.deskLabel}, ${p.roomName}`,
      meta: `${fmtDateHuman(p.date)}, ${fmtRange(p.start, p.end)}`,
    };
  }
  const p = b.preview;
  return {
    kind: "Nota sulla riunione",
    title: p.meetingTitle,
    meta: `${fmtDateHuman(p.date)}, ${fmtRange(p.start, p.end)}`,
  };
}

function MiniTimeline({
  others,
  start,
  end,
  cancelled,
}: {
  others: { start: number; end: number }[];
  start: number;
  end: number;
  cancelled?: boolean;
}) {
  return (
    <div aria-hidden>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--jv-slate)]/70">
        {others.map((o, i) => (
          <span
            key={i}
            className="absolute inset-y-0 rounded-full bg-[var(--jv-steel)]/55"
            style={{ left: `${axisPct(o.start)}%`, width: `${axisPct(o.end) - axisPct(o.start)}%` }}
          />
        ))}
        <motion.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
          className={cn(
            "absolute inset-y-0 origin-left rounded-full",
            cancelled
              ? "border border-dashed border-[var(--jv-steel)] bg-transparent"
              : "bg-[var(--jv-cobalt)]",
          )}
          style={{ left: `${axisPct(start)}%`, width: `${axisPct(end) - axisPct(start)}%` }}
        />
      </div>
      <div className="jv-num relative mt-1 h-3 text-[9.5px] text-[var(--jv-text-faint)]">
        {[7, 10, 13, 16, 19].map((h) => (
          <span key={h} className="absolute -translate-x-1/2" style={{ left: `${axisPct(h * 60)}%` }}>
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface BubbleCardProps {
  bubble: Bubble;
  onOpen: (bubble: Bubble, origin: DOMRect) => void;
  /** Versione compatta per la striscia delle risposte nell'overlay. */
  compact?: boolean;
  /** Sfasa il galleggiamento rispetto alle altre bolle. */
  seed?: number;
}

/* Fase stabile ricavata dall'id, così ogni bolla ondeggia in modo diverso dalle altre. */
function idPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return h / 100;
}

/* Profondità delle parti in rilievo, in px: titolo e stato stanno sopra la faccia. */
const RAISED = { transform: "translateZ(14px)" } as const;
const RAISED_LOW = { transform: "translateZ(7px)" } as const;

/*
  Bolla: riassunto grafico dell'azione eseguita, resa come un oggetto
  solido che galleggia (vedi floating-3d.tsx). Non si apre da sola, si
  ingrandisce con un click per leggere e toccare i dati nella vista intera.
*/
export function BubbleCard({ bubble, onOpen, compact, seed = 0 }: BubbleCardProps) {
  const h = bubbleHeading(bubble);
  const dead = bubble.kind === "booking" ? bubble.preview.cancelled : bubble.preview.removed;
  const status =
    bubble.kind === "booking" ? (dead ? "Annullata" : "Confermata") : dead ? "Eliminata" : "Aggiunta";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 340, damping: 28 }}
      className={cn(compact ? "w-[250px] shrink-0" : "w-full sm:w-[310px]")}
    >
      <Floating3D seed={seed + idPhase(bubble.id)} amplitude={compact ? 0.6 : 1}>
        <button
          type="button"
          onClick={(e) => onOpen(bubble, e.currentTarget.getBoundingClientRect())}
          aria-label={`Apri ${h.kind.toLowerCase()}: ${h.title}, ${h.meta}`}
          style={{ transformStyle: "preserve-3d" }}
          className={cn(
            "jv-panel group block w-full rounded-2xl p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
            dead && "opacity-75",
          )}
        >
          <div className="flex items-center gap-2" style={RAISED_LOW}>
            <span className="jv-label">{h.kind}</span>
            <Badge variant={dead ? "neutral" : "cobalt"} className="ml-auto">
              {status}
            </Badge>
          </div>

          <p
            className={cn(
              "mt-2.5 text-[14px] font-semibold text-[var(--jv-ink)]",
              dead && "line-through decoration-[var(--jv-steel)]",
            )}
            style={RAISED}
          >
            {h.title}
          </p>
          <p className="jv-num mt-0.5 text-[12px] text-[var(--jv-text-dim)]" style={RAISED_LOW}>
            {h.meta}
          </p>

          <div className={cn("mt-3", compact && "hidden")}>
            {bubble.kind === "booking" ? (
              <MiniTimeline
                others={bubble.preview.others}
                start={bubble.preview.start}
                end={bubble.preview.end}
                cancelled={bubble.preview.cancelled}
              />
            ) : (
              <blockquote className="border-l-2 border-[var(--jv-cobalt)] pl-2.5">
                <p
                  className={cn(
                    "line-clamp-3 text-[12.5px] leading-[1.45] text-[var(--jv-graphite)]",
                    bubble.preview.removed && "line-through",
                  )}
                >
                  {bubble.preview.noteText}
                </p>
                {bubble.preview.attendees.length > 0 && (
                  <p className="jv-label mt-1">Con {bubble.preview.attendees.join(", ")}</p>
                )}
              </blockquote>
            )}
          </div>

          <span
            className={cn(
              "flex items-center gap-1.5 text-[12px] font-medium text-[var(--jv-cobalt)]",
              compact ? "mt-2" : "mt-3",
            )}
            style={RAISED_LOW}
          >
            <Maximize2 className="h-3.5 w-3.5 transition-transform group-hover:scale-110" aria-hidden />
            {compact ? "Apri" : "Apri la vista completa"}
          </span>
        </button>
      </Floating3D>
    </motion.div>
  );
}
