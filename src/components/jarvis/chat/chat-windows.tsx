"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AREA_LABEL, type Bubble } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { BookingView } from "./booking-view";
import { bubbleHeading } from "./bubble-card";
import { NoteView } from "./note-view";

export interface WindowEntry {
  bubble: Bubble;
  /** Rettangolo della sfera cliccata: da lì esce la finestra. */
  origin: DOMRect | null;
  /** Posizione nella cascata delle finestre appena aperte. */
  slot: number;
  /** Aperta insieme ad altre con «Apri tutte»: occupa la sua colonna, una accanto all'altra. */
  tile?: { index: number; count: number };
}

export interface ChatWindowsProps {
  /** In ordine di sovrapposizione: l'ultima sta davanti. */
  windows: WindowEntry[];
  /** Bolle aggiornate (annullata, nota eliminata) senza richiudere la finestra. */
  resolve: (bubble: Bubble) => Bubble;
  onClosed: (bubbleId: string) => void;
  onFocus: (bubbleId: string) => void;
  onPatch: (bubbleId: string, patch: Partial<Bubble["preview"]>) => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Bounds {
  w: number;
  h: number;
}

type ResizeDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/* Maniglie su tutti i bordi e gli angoli (gli angoli stanno sopra i bordi). */
const RESIZE_HANDLES: Array<{ dir: ResizeDir; cls: string }> = [
  { dir: "n", cls: "left-4 right-4 -top-1 h-2.5 cursor-ns-resize" },
  { dir: "s", cls: "left-4 right-4 -bottom-1 h-2.5 cursor-ns-resize" },
  { dir: "w", cls: "top-4 bottom-4 -left-1 w-2.5 cursor-ew-resize" },
  { dir: "e", cls: "top-4 bottom-4 -right-1 w-2.5 cursor-ew-resize" },
  { dir: "nw", cls: "-left-1 -top-1 h-5 w-5 cursor-nwse-resize" },
  { dir: "ne", cls: "-right-1 -top-1 h-5 w-5 cursor-nesw-resize" },
  { dir: "sw", cls: "-bottom-1 -left-1 h-5 w-5 cursor-nesw-resize" },
  { dir: "se", cls: "-bottom-1 -right-1 h-5 w-5 cursor-nwse-resize" },
];

const MIN_W = 380;
const MIN_H = 300;
/* Sotto questa larghezza la finestra riempie l'area e non si sposta. */
const COMPACT_W = 720;

/*
  Strato delle finestre: sta sopra la cronologia e lascia libere la barra
  laterale e la barra per scrivere. Lo strato non cattura i click, solo le
  finestre.
*/
export function ChatWindows({ windows, resolve, onClosed, onFocus, onPatch }: ChatWindowsProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);

  useLayoutEffect(() => {
    const el = layerRef.current;
    if (!el) return;
    const measure = () => setBounds({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layerOffset = useCallback(() => {
    const r = layerRef.current?.getBoundingClientRect();
    return { left: r?.left ?? 0, top: r?.top ?? 0 };
  }, []);

  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {bounds &&
        windows.map((w, order) => (
          <ChatWindow
            key={w.bubble.id}
            entry={w}
            bubble={resolve(w.bubble)}
            bounds={bounds}
            order={order}
            active={order === windows.length - 1}
            layerOffset={layerOffset}
            onClosed={onClosed}
            onFocus={onFocus}
            onPatch={onPatch}
          />
        ))}
    </div>
  );
}

/* Sotto questa larghezza tre colonne sarebbero troppo strette: si passa alla cascata. */
const TILE_MIN_COL = 300;

function initialRect(bounds: Bounds, slot: number, tile?: WindowEntry["tile"]): Rect {
  if (bounds.w < COMPACT_W) return { x: 8, y: 8, w: bounds.w - 16, h: bounds.h - 16 };
  if (tile && tile.count > 1) {
    const gap = 10;
    const w = Math.floor((bounds.w - 16 - gap * (tile.count - 1)) / tile.count);
    if (w >= TILE_MIN_COL) {
      return {
        x: 8 + tile.index * (w + gap),
        y: 10,
        w,
        h: Math.min(bounds.h - 20, 720),
      };
    }
  }
  const w = Math.min(bounds.w - 32, 900);
  const h = Math.min(Math.round(bounds.h * 0.72), 640);
  const step = (slot % 5) * 28;
  return {
    x: Math.max(8, Math.min(bounds.w - w - 8, (bounds.w - w) / 2 + step - 56)),
    y: Math.max(8, Math.min(bounds.h - h - 8, 12 + step)),
    w,
    h,
  };
}

interface ChatWindowProps {
  entry: WindowEntry;
  bubble: Bubble;
  bounds: Bounds;
  order: number;
  active: boolean;
  layerOffset: () => { left: number; top: number };
  onClosed: (bubbleId: string) => void;
  onFocus: (bubbleId: string) => void;
  onPatch: ChatWindowsProps["onPatch"];
}

function ChatWindow({
  entry,
  bubble,
  bounds,
  order,
  active,
  layerOffset,
  onClosed,
  onFocus,
  onPatch,
}: ChatWindowProps) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<Rect>(() => initialRect(bounds, entry.slot, entry.tile));
  const [closeTo, setCloseTo] = useState<{ x: number; y: number } | null | undefined>(undefined);
  const compact = bounds.w < COMPACT_W;

  /* Effetto dock: parte dal centro della sfera cliccata. */
  const [from] = useState(() => {
    if (!entry.origin || reduce) return null;
    const off = layerOffset();
    return {
      x: entry.origin.left + entry.origin.width / 2 - (off.left + rect.x + rect.w / 2),
      y: entry.origin.top + entry.origin.height / 2 - (off.top + rect.y + rect.h / 2),
    };
  });

  /* Sempre dentro lo strato, anche se la finestra del browser si restringe. */
  const view: Rect = compact
    ? { x: 8, y: 8, w: bounds.w - 16, h: bounds.h - 16 }
    : {
        w: Math.min(rect.w, bounds.w - 8),
        h: Math.min(rect.h, bounds.h - 8),
        x: Math.max(0, Math.min(rect.x, bounds.w - Math.min(rect.w, bounds.w - 8))),
        y: Math.max(0, Math.min(rect.y, bounds.h - Math.min(rect.h, bounds.h - 8))),
      };

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  /* Chiusura: la finestra rientra nella sfera, che nel frattempo è rimasta nella cronologia. */
  const close = useCallback(() => {
    if (closeTo !== undefined) return;
    const orb = document.querySelector<HTMLElement>(`[data-orb-id="${CSS.escape(bubble.id)}"]`);
    const r = orb?.getBoundingClientRect();
    if (!orb || !r || reduce || r.width === 0) {
      setCloseTo(null);
      return;
    }
    const off = layerOffset();
    setCloseTo({
      x: r.left + r.width / 2 - (off.left + view.x + view.w / 2),
      y: r.top + r.height / 2 - (off.top + view.y + view.h / 2),
    });
  }, [bubble.id, closeTo, layerOffset, reduce, view.h, view.w, view.x, view.y]);

  const startDrag = (e: React.PointerEvent<HTMLElement>, mode: "move" | { resize: ResizeDir }) => {
    if (compact || e.button !== 0) return;
    if (mode === "move" && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const start = view;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (mode === "move") {
        setRect({
          ...start,
          x: Math.max(0, Math.min(bounds.w - start.w, start.x + dx)),
          y: Math.max(0, Math.min(bounds.h - 48, start.y + dy)),
        });
        return;
      }
      /* Da ogni bordo e angolo: il lato opposto resta fermo. */
      const dir = mode.resize;
      const right = start.x + start.w;
      const bottom = start.y + start.h;
      let x = start.x;
      let y = start.y;
      let w = start.w;
      let h = start.h;
      if (dir.includes("e")) w = Math.max(MIN_W, Math.min(bounds.w - start.x, start.w + dx));
      if (dir.includes("s")) h = Math.max(MIN_H, Math.min(bounds.h - start.y, start.h + dy));
      if (dir.includes("w")) {
        w = Math.max(MIN_W, Math.min(right, start.w - dx));
        x = right - w;
      }
      if (dir.includes("n")) {
        h = Math.max(MIN_H, Math.min(bottom, start.h - dy));
        y = bottom - h;
      }
      setRect({ x, y, w, h });
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const h = bubbleHeading(bubble);
  const closing = closeTo !== undefined;

  return (
    <motion.div
      ref={rootRef}
      role="group"
      aria-label={`${h.kind}: ${h.title}`}
      tabIndex={-1}
      onPointerDownCapture={() => !active && onFocus(bubble.id)}
      onKeyDown={(e) => {
        /* Con un messaggio di conferma aperto Esc chiude quello, non la finestra. */
        if (e.key !== "Escape" || e.defaultPrevented) return;
        if (document.querySelector('[data-slot="alert-dialog-content"],[data-slot="dialog-content"]')) return;
        e.stopPropagation();
        close();
      }}
      initial={from ? { x: from.x, y: from.y, scale: 0.1, opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
      animate={
        closing
          ? {
              x: closeTo?.x ?? 0,
              y: closeTo?.y ?? 0,
              scale: closeTo ? 0.1 : 0.96,
              opacity: 0,
              transition: { duration: 0.3, ease: [0.5, 0, 0.75, 0] },
            }
          : {
              x: 0,
              y: 0,
              scale: 1,
              opacity: 1,
              /* Molla con un piccolo rimbalzo, come una finestra che esce dal dock. */
              transition: { type: "spring", stiffness: 240, damping: 17, mass: 0.9 },
            }
      }
      onAnimationComplete={() => closing && onClosed(bubble.id)}
      style={{
        position: "absolute",
        left: view.x,
        top: view.y,
        width: view.w,
        height: view.h,
        zIndex: order + 1,
        transformOrigin: "center",
      }}
      className={cn(
        "neu-window pointer-events-auto flex flex-col overflow-hidden rounded-2xl border bg-[var(--jv-bg)] outline-none transition-shadow",
        active
          ? "border-[var(--jv-border-strong)] shadow-[0_36px_80px_-28px_rgb(0_0_0/0.9)]"
          : "border-[var(--jv-border)] shadow-[0_16px_36px_-24px_rgb(0_0_0/0.7)]",
      )}
    >
      <header
        onPointerDown={(e) => startDrag(e, "move")}
        className={cn(
          "flex shrink-0 touch-none items-center gap-3 border-b border-[var(--jv-border)] bg-[var(--jv-surface)] px-4 py-2.5 select-none",
          !compact && "cursor-grab active:cursor-grabbing",
        )}
      >
        {/*
          TODO (più avanti): aggiornamento in tempo reale. Quando le azioni
          partono via API, la finestra dovrà ricevere le variazioni (stream o
          polling) e aggiornare la micropagina senza riaprirla. Per ora c'è
          solo il simbolo.
        */}
        <span aria-hidden className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--luce-ok,var(--jv-cobalt))] opacity-40 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--luce-ok,var(--jv-cobalt))]" />
        </span>
        <span className="sr-only">Aggiornata</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-[var(--jv-ink)]">
            {h.title}
          </h2>
          <p className="jv-num flex flex-wrap items-center gap-x-2 text-[11.5px] text-[var(--jv-text-dim)]">
            {h.meta}
            <Badge variant="neutral">{AREA_LABEL[bubble.area]}</Badge>
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={close} aria-label="Chiudi la finestra">
          <X aria-hidden />
          <kbd className="jv-num hidden rounded bg-[var(--jv-slate)] px-1 text-[10px] sm:inline">Esc</kbd>
        </Button>
      </header>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, delay: 0.18 }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6"
      >
        <div className="mx-auto max-w-[1000px]">
          {bubble.kind === "booking" ? (
            <BookingView bubble={bubble} onChanged={(patch) => onPatch(bubble.id, patch)} />
          ) : (
            <NoteView bubble={bubble} onChanged={(patch) => onPatch(bubble.id, patch)} />
          )}
        </div>
      </motion.div>

      {!compact &&
        RESIZE_HANDLES.map((hd) => (
          <span
            key={hd.dir}
            aria-hidden
            onPointerDown={(e) => startDrag(e, { resize: hd.dir })}
            className={cn("absolute z-10 touch-none", hd.cls)}
          />
        ))}
      {!compact && (
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          className="pointer-events-none absolute right-0 bottom-0 h-5 w-5 text-[var(--jv-steel)]"
        >
          <path d="M16 6 6 16M16 11l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </motion.div>
  );
}
