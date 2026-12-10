"use client";

import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { Armchair, Check, NotebookPen, X } from "lucide-react";
import { useRef } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtDateHuman, fmtRange } from "@/lib/jarvis/chat/time";
import type { Bubble } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { OrbTicks } from "./orb-ticks";
import { useTheme } from "./theme";

/* Asse orario delle linee del tempo nelle viste: 07:00–20:00. */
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

export function bubbleIsDead(b: Bubble): boolean {
  return b.kind === "booking" ? !!b.preview.cancelled : !!b.preview.removed;
}

export interface BubbleOrbProps {
  bubble: Bubble;
  onOpen: (bubble: Bubble, origin: DOMRect) => void;
  /** Sfasa il movimento rispetto alle altre sfere. */
  seed?: number;
  size?: "md" | "sm";
}

/* Fase stabile ricavata dall'id, così ogni sfera si muove in modo diverso dalle altre. */
function idPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return h / 100;
}

/* Lente di vetro: corpo scuro, luce in alto a sinistra, un filo di colore in basso. */
const LENS: React.CSSProperties = {
  background: [
    "radial-gradient(circle at 30% 20%, color-mix(in oklab, white 26%, transparent) 0%, transparent 32%)",
    "radial-gradient(circle at 70% 88%, color-mix(in oklab, var(--jv-signal) 30%, transparent) 0%, transparent 58%)",
    "radial-gradient(circle at 50% 55%, var(--jv-panel-2), var(--jv-inset))",
  ].join(", "),
  boxShadow: [
    "inset 0 1.5px 1px color-mix(in oklab, white 30%, transparent)",
    "inset 0 -8px 14px color-mix(in oklab, black 45%, transparent)",
  ].join(", "),
};

/* Vetro liquido del tema Mustang chiaro: luce in alto a sinistra, riflesso di colore in basso. */
const GLASS: React.CSSProperties = {
  background: [
    "radial-gradient(circle at 30% 22%, color-mix(in oklab, white 88%, transparent) 0%, transparent 34%)",
    "radial-gradient(circle at 72% 84%, color-mix(in oklab, var(--jv-cobalt-bright) 55%, transparent) 0%, transparent 62%)",
    "color-mix(in oklab, var(--jv-cobalt) 20%, transparent)",
  ].join(", "),
  backdropFilter: "blur(14px) saturate(180%)",
  WebkitBackdropFilter: "blur(14px) saturate(180%)",
  boxShadow: [
    "inset 0 1.5px 1px color-mix(in oklab, white 85%, transparent)",
    "inset 0 -8px 14px color-mix(in oklab, var(--jv-cobalt) 28%, transparent)",
    "inset 0 0 0 1px color-mix(in oklab, white 45%, transparent)",
    "0 12px 24px -10px color-mix(in oklab, var(--jv-cobalt) 60%, transparent)",
  ].join(", "),
};

/* Sfera neumorphic: rilievo dello stesso grigio dello sfondo, luce in alto a sinistra. */
const SOFT: React.CSSProperties = {
  background: "linear-gradient(145deg, #f6f7fa, #e3e5ec)",
  boxShadow: [
    "8px 8px 16px var(--neu-dark)",
    "-8px -8px 16px var(--neu-light)",
    "inset 1px 1px 2px #ffffff",
  ].join(", "),
};

/* Anello di alluminio: cornice sottile che non si deforma. */
const RIM: React.CSSProperties = {
  background: "var(--luce-rim, linear-gradient(145deg, var(--jv-chrome), var(--jv-steel)))",
  boxShadow: "0 12px 22px -12px rgb(0 0 0 / 0.85)",
};

/*
  Bolla: una lente di vetro in una cornice di alluminio, con l'icona
  dell'azione e una corona di tacche come sul bordo di un quadrante. La lente
  respira piano, la sfera galleggia; con il mouse sopra si gonfia un poco. Non si apre da sola: un click la espande in una finestra
  (vedi chat-windows.tsx). Titolo e orario sono nel tooltip.
  Con prefers-reduced-motion resta ferma.
*/
export function BubbleOrb({ bubble, onOpen, seed = 0, size = "md" }: BubbleOrbProps) {
  const reduce = useReducedMotion();
  /* Mustang chiaro: sfera di vetro senza cornice. Gli altri temi: lente con anello e tacche. */
  const themeId = useTheme().theme;
  const soft = themeId === "neu";
  const glass = themeId === "mustang" || soft;
  const hostRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(hostRef, { margin: "120px" });
  const phase = seed + idPhase(bubble.id);

  const y = useMotionValue(0);
  const radius = useMotionValue("50%");
  const glint = useMotionValue(0);

  useAnimationFrame((t) => {
    if (reduce || !inView) return;
    const s = t / 1000;
    y.set(Math.sin(s * 1.05 + phase * 2.1) * -3 - 3);
    /* La sfera morbida resta tonda e senza riflesso: niente da ricalcolare ogni fotogramma. */
    if (soft) return;
    /* La lente respira appena dentro la cornice: quattro valori tra 47% e 53%. */
    const a = 50 + Math.sin(s * 0.9 + phase) * 3;
    const b = 50 + Math.sin(s * 0.7 + phase * 1.7) * 3;
    const c = 50 + Math.sin(s * 0.8 + phase * 2.3) * 3;
    const d = 50 + Math.sin(s * 1.1 + phase * 0.6) * 3;
    radius.set(`${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`);
    glint.set(((s * 18 + phase * 40) % 360) - 180);
  });

  const h = bubbleHeading(bubble);
  const dead = bubbleIsDead(bubble);
  const Icon = bubble.kind === "booking" ? Armchair : NotebookPen;
  const px = size === "md" ? 64 : 46;
  const iconBox = size === "md" ? "h-6 w-6" : "h-[18px] w-[18px]";

  return (
    <motion.span
      ref={hostRef}
      initial={{ opacity: 0, scale: 0.3 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
      className="relative inline-grid place-items-center"
      style={{ width: glass ? px + 6 : px + 14, height: glass ? px + 6 : px + 14 }}
    >
      {!glass && <OrbTicks size={px + 14} className={cn("pointer-events-none absolute inset-0", dead && "opacity-40")} />}
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.button
            type="button"
            data-orb-id={bubble.id}
            onClick={(e) => onOpen(bubble, e.currentTarget.getBoundingClientRect())}
            aria-label={`Apri ${h.kind.toLowerCase()}: ${h.title}, ${h.meta}`}
            whileHover={reduce ? undefined : { scale: 1.1 }}
            whileTap={reduce ? undefined : { scale: 0.94 }}
            transition={{ type: "spring", stiffness: 320, damping: 16 }}
            style={{ y, width: px, height: px, ...(glass ? null : RIM) }}
            className={cn(
              "relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--jv-bg)]",
              !glass && "p-[2.5px]",
              dead && "opacity-60 saturate-0",
            )}
          >
            <motion.span
              aria-hidden
              className={cn("relative block h-full w-full overflow-hidden", glass && "absolute inset-0")}
              style={{ ...(soft ? SOFT : glass ? GLASS : LENS), borderRadius: soft ? "50%" : radius }}
            >
              {/* Riflesso che gira piano sulla superficie */}
              {!soft && <motion.span
                className="absolute -inset-1/4"
                style={{
                  rotate: glint,
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, color-mix(in oklab, white 40%, transparent) 26deg, transparent 64deg, transparent 360deg)",
                  filter: "blur(6px)",
                  opacity: 0.5,
                }}
              />}
            </motion.span>
            <Icon
              className={cn("absolute inset-0 m-auto", glass ? "text-[var(--jv-cobalt)]" : "text-[var(--jv-signal)]", iconBox)}
              strokeWidth={1.75}
              aria-hidden
            />
            <span
              aria-hidden
              className="absolute -right-1 -bottom-1 grid h-[18px] w-[18px] place-items-center rounded-full border border-[var(--jv-border-strong)] bg-[var(--jv-surface)]"
              style={{ color: dead ? "var(--jv-text-faint)" : "var(--luce-ok, var(--jv-cobalt))" }}
            >
              {dead ? <X className="h-2.5 w-2.5" strokeWidth={2.5} /> : <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
            </span>
          </motion.button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[260px]">
          <span className="block text-[11px] opacity-80">{h.kind}</span>
          <span className={cn("block font-medium", dead && "line-through")}>{h.title}</span>
          <span className="jv-num block text-[11px] opacity-80">{h.meta}</span>
        </TooltipContent>
      </Tooltip>
    </motion.span>
  );
}
