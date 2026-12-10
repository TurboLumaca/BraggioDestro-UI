"use client";

import {
  memo,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import {
  Maximize2,
  Minimize2,
  Minus,
  RectangleHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  KEEP_VISIBLE,
  MIN_H,
  MIN_W,
  DOCK_SPACE,
  TITLEBAR_H,
  RATIOS,
  clamp,
  fitRect,
  usable,
  snapZone,
  zoneRect,
  type Rect,
  type RatioId,
  type Size,
  type Zone,
} from "./geometry";
import { ratioValue } from "./state";
import type { WindowApi } from "./use-window-manager";
import { type WinState } from "./state";

/* ── Finestra ───────────────────────────────────────────────────────── */

type Dir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const HANDLES: Array<{ dir: Dir; cls: string }> = [
  { dir: "n", cls: "left-3 right-3 -top-1 h-2 cursor-ns-resize" },
  { dir: "s", cls: "left-3 right-3 -bottom-1 h-2 cursor-ns-resize" },
  { dir: "w", cls: "top-3 bottom-3 -left-1 w-2 cursor-ew-resize" },
  { dir: "e", cls: "top-3 bottom-3 -right-1 w-2 cursor-ew-resize" },
  { dir: "nw", cls: "-left-1 -top-1 h-4 w-4 cursor-nwse-resize" },
  { dir: "ne", cls: "-right-1 -top-1 h-4 w-4 cursor-nesw-resize" },
  { dir: "sw", cls: "-bottom-1 -left-1 h-4 w-4 cursor-nesw-resize" },
  { dir: "se", cls: "-bottom-1 -right-1 h-4 w-4 cursor-nwse-resize" },
];

export type WindowMeta = { title: string; group?: string; icon: LucideIcon };

export function displayRect(w: WinState, bounds: Size, compact: boolean): Rect {
  if (compact || w.maximized) {
    const u = usable(bounds);
    return { x: 0, y: 0, w: u.w, h: u.h };
  }
  return w.rect;
}

/* Blocca la selezione del testo e fissa il cursore durante un'interazione. */
export function lockPointer(cursor: string) {
  const prevSelect = document.body.style.userSelect;
  const prevCursor = document.body.style.cursor;
  document.body.style.userSelect = "none";
  document.body.style.cursor = cursor;
  return () => {
    document.body.style.userSelect = prevSelect;
    document.body.style.cursor = prevCursor;
  };
}

export const WindowFrame = memo(function WindowFrame({
  win,
  bounds,
  compact,
  focused,
  meta,
  api,
  onSnapPreview,
  children,
}: {
  win: WinState;
  bounds: Size;
  compact: boolean;
  focused: boolean;
  meta: WindowMeta;
  api: WindowApi;
  onSnapPreview: (r: Rect | null) => void;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [interacting, setInteracting] = useState(false);
  const Icon = meta.icon;
  const rect = displayRect(win, bounds, compact);
  const ratio = ratioValue(win.ratio);

  /* Copia aggiornata di ciò che serve alle interazioni (i listener vivono
     oltre il render in cui sono nati). */
  const live = useRef({ win, bounds });
  useEffect(() => {
    live.current = { win, bounds };
  });

  /* Spostamento dalla barra del titolo, con aggancio ai bordi. */
  const startMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || compact) return;
    if ((e.target as HTMLElement).closest("[data-no-drag]")) return;
    const parent = frameRef.current?.offsetParent as HTMLElement | null;
    if (!parent) return;
    e.preventDefault();
    api.focus(win.id);

    const pr = parent.getBoundingClientRect();
    const b = live.current.bounds;
    const startRect = live.current.win.maximized ? live.current.win.rect : displayRect(live.current.win, b, false);
    const wasMax = live.current.win.maximized;
    let base = startRect;
    let originX = e.clientX;
    let originY = e.clientY;
    let moved = false;
    let zone: Zone | null = null;
    const unlock = lockPointer("grabbing");

    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      if (!moved) {
        moved = true;
        setInteracting(true);
        if (wasMax) {
          /* Staccata da schermo intero: torna alla misura di prima e si
             posiziona in modo che il puntatore resti sulla barra. */
          const u = usable(b);
          const frac = clamp((ev.clientX - pr.left) / u.w, 0, 1);
          base = fitRect(
            { ...startRect, x: ev.clientX - pr.left - startRect.w * frac, y: ev.clientY - pr.top - TITLEBAR_H / 2 },
            u,
          );
          originX = ev.clientX;
          originY = ev.clientY;
        }
      }
      const u = usable(b);
      const next: Rect = {
        ...base,
        x: clamp(base.x + ev.clientX - originX, KEEP_VISIBLE - base.w, b.w - KEEP_VISIBLE),
        y: clamp(base.y + ev.clientY - originY, 0, u.h + DOCK_SPACE - TITLEBAR_H),
      };
      api.setRect(win.id, next);
      zone = snapZone(ev.clientX - pr.left, ev.clientY - pr.top, b);
      onSnapPreview(zone ? zoneRect(zone, b) : null);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      unlock();
      setInteracting(false);
      onSnapPreview(null);
      if (!moved || !zone) return;
      if (zone === "max") {
        api.maximize(win.id, base);
      } else {
        api.setRect(win.id, zoneRect(zone, b));
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /* Ridimensionamento da ogni bordo e angolo, anche a formato bloccato. */
  const startResize = (e: ReactPointerEvent<HTMLDivElement>, dir: Dir) => {
    if (e.button !== 0 || compact || win.maximized) return;
    e.preventDefault();
    e.stopPropagation();
    api.focus(win.id);

    const b = live.current.bounds;
    const r0 = win.rect;
    const right = r0.x + r0.w;
    const bottom = r0.y + r0.h;
    const hasW = dir.includes("w");
    const hasN = dir.includes("n");
    const horizontal = dir.includes("e") || hasW;
    const vertical = dir.includes("s") || hasN;
    const cursor = HANDLES.find((h) => h.dir === dir)?.cls.match(/cursor-[a-z-]+/)?.[0].replace("cursor-", "") ?? "default";
    const unlock = lockPointer(cursor);
    setInteracting(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - e.clientX;
      const dy = ev.clientY - e.clientY;
      const maxW = hasW ? right : b.w - r0.x;
      const maxH = hasN ? bottom : b.h - r0.y;
      let w = horizontal ? (hasW ? r0.w - dx : r0.w + dx) : r0.w;
      let h = vertical ? (hasN ? r0.h - dy : r0.h + dy) : r0.h;
      if (ratio) {
        if (!horizontal) w = h * ratio;
        w = clamp(w, Math.max(MIN_W, MIN_H * ratio), Math.min(maxW, maxH * ratio));
        h = w / ratio;
      } else {
        w = clamp(w, MIN_W, maxW);
        h = clamp(h, MIN_H, maxH);
      }
      api.setRect(win.id, {
        w,
        h,
        x: hasW ? right - w : r0.x,
        y: hasN ? bottom - h : r0.y,
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      unlock();
      setInteracting(false);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const hidden = win.minimized || (compact && !focused);

  return (
    <motion.div
      ref={frameRef}
      role="region"
      data-window={win.id}
      aria-label={meta.title}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      onPointerDownCapture={() => api.focus(win.id)}
      initial={{ opacity: 0, scale: 0.96, y: 14 }}
      animate={
        hidden
          ? { opacity: 0, scale: 0.9, y: 36, transitionEnd: { visibility: "hidden" } }
          : { opacity: 1, scale: 1, y: 0, visibility: "visible" }
      }
      exit={{ opacity: 0, scale: 0.96, y: 10 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "neu-window pointer-events-auto absolute flex flex-col overflow-hidden border bg-[var(--jv-surface)]",
        compact || win.maximized ? "rounded-none" : "rounded-xl",
        focused
          ? "border-[var(--jv-cobalt)]/45 shadow-[0_28px_70px_rgba(15,23,42,0.28)]"
          : "border-[var(--jv-border)] shadow-[0_14px_36px_rgba(15,23,42,0.14)]",
        !interacting && "[transition:left_.24s,top_.24s,width_.24s,height_.24s,box-shadow_.2s,border-color_.2s]",
      )}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: win.z }}
    >
      {/* barra del titolo: tutta trascinabile, doppio click per ingrandire */}
      <div
        onPointerDown={startMove}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest("[data-no-drag]") && !compact) api.toggleMax(win.id);
        }}
        className={cn(
          "flex shrink-0 touch-none select-none items-center gap-2 border-b px-3",
          compact ? "" : "cursor-grab active:cursor-grabbing",
          focused
            ? "border-[var(--jv-cobalt)]/20 bg-[color-mix(in_oklab,var(--jv-surface)_82%,var(--jv-cobalt)_6%)]"
            : "border-[var(--jv-border)] bg-[var(--jv-bg)]",
        )}
        style={{ height: TITLEBAR_H }}
      >
        <Icon
          className={cn("h-4 w-4 shrink-0", focused ? "text-[var(--jv-cobalt)]" : "text-[var(--jv-text-faint)]")}
          aria-hidden
        />
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          {meta.group && (
            <span className="hidden truncate text-[11.5px] text-[var(--jv-text-faint)] sm:inline">{meta.group} ›</span>
          )}
          <h2
            className={cn(
              "truncate text-[13px] font-semibold",
              focused ? "text-[var(--jv-ink)]" : "text-[var(--jv-text-dim)]",
            )}
          >
            {meta.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-0.5" data-no-drag>
          {!compact && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Formato della finestra"
                  title="Formato della finestra"
                  className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                >
                  <RectangleHorizontal className="h-3.5 w-3.5" aria-hidden />
                  <span className="jv-num hidden md:inline">{win.ratio === "free" ? "Libero" : win.ratio}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuLabel className="text-[11px] font-medium text-[var(--jv-text-faint)]">
                  Formato finestra
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup value={win.ratio} onValueChange={(v) => api.setRatio(win.id, v as RatioId)}>
                  {RATIOS.map((r) => (
                    <DropdownMenuRadioItem key={r.id} value={r.id} className="text-[12.5px]">
                      {r.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <TitleButton label="Minimizza nella dock" onClick={() => api.minimize(win.id)}>
            <Minus className="h-3.5 w-3.5" aria-hidden />
          </TitleButton>
          {!compact && (
            <TitleButton
              label={win.maximized ? "Ripristina dimensione" : "Ingrandisci"}
              onClick={() => api.toggleMax(win.id)}
            >
              {win.maximized ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden />
              )}
            </TitleButton>
          )}
          <TitleButton label="Chiudi" onClick={() => api.close(win.id)} danger>
            <X className="h-3.5 w-3.5" aria-hidden />
          </TitleButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>

      {!compact &&
        !win.maximized &&
        HANDLES.map((h) => (
          <div
            key={h.dir}
            aria-hidden
            onPointerDown={(e) => startResize(e, h.dir)}
            className={cn("absolute z-20 touch-none", h.cls)}
          />
        ))}
    </motion.div>
  );
});

export function TitleButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-[var(--jv-text-dim)] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
        danger
          ? "hover:bg-[var(--jv-orange-soft)] hover:text-[var(--jv-amber-ink)]"
          : "hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)]",
      )}
    >
      {children}
    </button>
  );
}


