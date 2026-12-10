"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Minus,
  RectangleHorizontal,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/*
  ── Gestore di finestre · desktop sopra la scena orbitale ───────────────
  Ogni sottocategoria si apre come finestra libera: trascinabile da tutta
  la barra del titolo, ridimensionabile da ogni bordo e angolo, con formato
  (16:9, 9:16, 4:3, 3:4 o libero), minimizza (va nella dock), ingrandisci e
  chiudi. Trascinando verso i bordi la finestra si aggancia (metà schermo,
  quarti, schermo intero), come su un desktop. Si possono aprire quante
  finestre si vuole; l'ellisse resta il fondale.

  Lo stato riparte sempre da zero al ricaricamento. Le disposizioni (quali
  finestre, dove, quanto grandi) si salvano SOLO su richiesta dalla dock e
  restano nel browser (localStorage), in proporzione alla scena.
*/

/* ── Geometria ──────────────────────────────────────────────────────── */

export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

const MIN_W = 300;
const MIN_H = 220;
const DOCK_SPACE = 60; /* striscia in basso lasciata libera alla dock */
const COMPACT_BELOW = 640; /* sotto questa larghezza: una finestra a pieno schermo */
const KEEP_VISIBLE = 96; /* porzione di barra che deve restare raggiungibile */
const TITLEBAR_H = 40;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/* Area utile: la scena meno la striscia della dock. */
const usable = (b: Size): Size => ({ w: b.w, h: Math.max(b.h - DOCK_SPACE, MIN_H) });

function fitRect(r: Rect, b: Size): Rect {
  const w = Math.min(r.w, b.w);
  const h = Math.min(r.h, b.h);
  return { w, h, x: clamp(r.x, 0, b.w - w), y: clamp(r.y, 0, b.h - h) };
}

export const RATIOS = [
  { id: "free", label: "Libero", value: null },
  { id: "16:9", label: "16:9 · orizzontale", value: 16 / 9 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:4", label: "3:4", value: 3 / 4 },
  { id: "9:16", label: "9:16 · verticale", value: 9 / 16 },
] as const;

type RatioId = (typeof RATIOS)[number]["id"];

/* ── Stato ──────────────────────────────────────────────────────────── */

export type WinState = {
  id: string;
  rect: Rect; /* rettangolo "normale" (quello da ripristinare se ingrandita) */
  z: number;
  minimized: boolean;
  maximized: boolean;
  ratio: RatioId;
};

type State = { wins: WinState[]; zTop: number };

type Action =
  | { type: "open"; id: string; bounds: Size }
  | { type: "focus"; id: string }
  | { type: "close"; id: string }
  | { type: "closeAll" }
  | { type: "minimize"; id: string }
  | { type: "toggleMax"; id: string }
  | { type: "maximize"; id: string; restore: Rect }
  | { type: "setRect"; id: string; rect: Rect }
  | { type: "setRatio"; id: string; ratio: RatioId; bounds: Size }
  | { type: "tile"; bounds: Size }
  | { type: "applyLayout"; layout: SavedLayout; bounds: Size }
  | { type: "clamp"; bounds: Size };

const initialState: State = { wins: [], zTop: 10 };

function ratioValue(id: RatioId) {
  return RATIOS.find((r) => r.id === id)?.value ?? null;
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "open": {
      const zTop = s.zTop + 1;
      if (s.wins.some((w) => w.id === a.id)) {
        return {
          zTop,
          wins: s.wins.map((w) => (w.id === a.id ? { ...w, z: zTop, minimized: false } : w)),
        };
      }
      /* La prima finestra si apre al centro, le successive a cascata. */
      const u = usable(a.bounds);
      const w = Math.min(clamp(u.w * 0.52, 420, 760), u.w);
      const h = Math.min(clamp(u.h * 0.72, 320, 620), u.h);
      const n = s.wins.length % 6;
      const rect = fitRect({ w, h, x: (u.w - w) / 2 + n * 30, y: (u.h - h) / 2 + n * 30 }, u);
      return {
        zTop,
        wins: [...s.wins, { id: a.id, rect, z: zTop, minimized: false, maximized: false, ratio: "free" }],
      };
    }
    case "focus": {
      const top = s.wins.reduce((m, w) => (w.minimized ? m : Math.max(m, w.z)), 0);
      const cur = s.wins.find((w) => w.id === a.id);
      if (!cur || (cur.z === top && !cur.minimized)) return s;
      const zTop = s.zTop + 1;
      return { zTop, wins: s.wins.map((w) => (w.id === a.id ? { ...w, z: zTop, minimized: false } : w)) };
    }
    case "close":
      return { ...s, wins: s.wins.filter((w) => w.id !== a.id) };
    case "closeAll":
      return { ...s, wins: [] };
    case "minimize":
      return { ...s, wins: s.wins.map((w) => (w.id === a.id ? { ...w, minimized: true } : w)) };
    case "toggleMax": {
      const zTop = s.zTop + 1;
      return {
        zTop,
        wins: s.wins.map((w) => (w.id === a.id ? { ...w, maximized: !w.maximized, minimized: false, z: zTop } : w)),
      };
    }
    case "maximize": {
      const zTop = s.zTop + 1;
      return {
        zTop,
        wins: s.wins.map((w) =>
          w.id === a.id ? { ...w, rect: a.restore, maximized: true, minimized: false, z: zTop } : w,
        ),
      };
    }
    case "setRect":
      return { ...s, wins: s.wins.map((w) => (w.id === a.id ? { ...w, rect: a.rect, maximized: false } : w)) };
    case "setRatio": {
      const r = ratioValue(a.ratio);
      return {
        ...s,
        wins: s.wins.map((w) => {
          if (w.id !== a.id) return w;
          if (r === null) return { ...w, ratio: a.ratio };
          /* Mantiene la larghezza, adatta l'altezza al formato e poi
             rientra nell'area utile restando centrata sul punto di prima. */
          const u = usable(a.bounds);
          let nw = clamp(w.rect.w, MIN_W, u.w);
          let nh = nw / r;
          if (nh > u.h) {
            nh = u.h;
            nw = nh * r;
          }
          if (nw < MIN_W) {
            nw = MIN_W;
            nh = nw / r;
          }
          const cx = w.rect.x + w.rect.w / 2;
          const cy = w.rect.y + w.rect.h / 2;
          return {
            ...w,
            ratio: a.ratio,
            maximized: false,
            rect: fitRect({ w: nw, h: nh, x: cx - nw / 2, y: cy - nh / 2 }, u),
          };
        }),
      };
    }
    case "tile": {
      const u = usable(a.bounds);
      const vis = s.wins.filter((w) => !w.minimized).sort((p, q) => p.z - q.z);
      if (vis.length === 0) return s;
      const cols = Math.ceil(Math.sqrt(vis.length));
      const rows = Math.ceil(vis.length / cols);
      const gap = 8;
      const cellH = (u.h - gap * (rows + 1)) / rows;
      const rects = new Map<string, Rect>();
      vis.forEach((w, i) => {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? vis.length - row * cols : cols;
        const col = i - row * cols;
        const cellW = (u.w - gap * (inRow + 1)) / inRow;
        rects.set(w.id, {
          x: gap + col * (cellW + gap),
          y: gap + row * (cellH + gap),
          w: Math.max(cellW, MIN_W * 0.6),
          h: Math.max(cellH, MIN_H * 0.6),
        });
      });
      return {
        ...s,
        wins: s.wins.map((w) => (rects.has(w.id) ? { ...w, rect: rects.get(w.id)!, maximized: false, ratio: "free" } : w)),
      };
    }
    case "applyLayout": {
      const u = usable(a.bounds);
      let z = s.zTop;
      const wins: WinState[] = a.layout.items.map((it) => {
        z += 1;
        return {
          id: it.id,
          z,
          minimized: it.minimized,
          maximized: it.maximized,
          ratio: "free",
          rect: fitRect({ x: it.x * u.w, y: it.y * u.h, w: it.w * u.w, h: it.h * u.h }, u),
        };
      });
      return { zTop: z, wins };
    }
    case "clamp": {
      const u = usable(a.bounds);
      return {
        ...s,
        wins: s.wins.map((w) => ({
          ...w,
          rect: fitRect({ ...w.rect, w: Math.max(Math.min(w.rect.w, u.w), Math.min(MIN_W, u.w)) }, u),
        })),
      };
    }
  }
}

/* ── Disposizioni salvate (localStorage, solo su richiesta) ─────────── */

type LayoutItem = { id: string; x: number; y: number; w: number; h: number; minimized: boolean; maximized: boolean };
export type SavedLayout = { id: string; name: string; items: LayoutItem[] };

const LAYOUTS_KEY = "jarvis.window-layouts.v1";

function readLayouts(): SavedLayout[] {
  try {
    const raw = window.localStorage.getItem(LAYOUTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (l): l is SavedLayout =>
        !!l && typeof l.id === "string" && typeof l.name === "string" && Array.isArray(l.items),
    );
  } catch {
    return [];
  }
}

function writeLayouts(layouts: SavedLayout[]) {
  try {
    window.localStorage.setItem(LAYOUTS_KEY, JSON.stringify(layouts));
  } catch {
    /* quota piena o storage disattivato: la disposizione resta valida in sessione */
  }
}

/* ── Hook: stato delle finestre + azioni stabili ────────────────────── */

export function useWindowManager(bounds: Size) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [layouts, setLayouts] = useState<SavedLayout[]>([]);

  /* Le azioni leggono le misure correnti da un ref, così restano stabili. */
  const boundsRef = useRef<Size>(bounds);
  const stateRef = useRef(state);
  useEffect(() => {
    boundsRef.current = bounds;
    stateRef.current = state;
  });

  useEffect(() => {
    const raf = requestAnimationFrame(() => setLayouts(readLayouts()));
    return () => cancelAnimationFrame(raf);
  }, []);

  /* Cambio di misura della scena (es. si apre l'assistente): le finestre rientrano. */
  useEffect(() => {
    if (bounds.w > 0 && bounds.h > 0) dispatch({ type: "clamp", bounds });
  }, [bounds]);

  const api = useMemo(() => {
    const b = (): Size => {
      const cur = boundsRef.current;
      return cur.w > 0 && cur.h > 0 ? cur : { w: 1000, h: 700 };
    };
    return {
      open: (id: string) => dispatch({ type: "open", id, bounds: b() }),
      focus: (id: string) => dispatch({ type: "focus", id }),
      close: (id: string) => dispatch({ type: "close", id }),
      closeAll: () => dispatch({ type: "closeAll" }),
      minimize: (id: string) => dispatch({ type: "minimize", id }),
      toggleMax: (id: string) => dispatch({ type: "toggleMax", id }),
      maximize: (id: string, restore: Rect) => dispatch({ type: "maximize", id, restore }),
      setRect: (id: string, rect: Rect) => dispatch({ type: "setRect", id, rect }),
      setRatio: (id: string, ratio: RatioId) => dispatch({ type: "setRatio", id, ratio, bounds: b() }),
      tile: () => dispatch({ type: "tile", bounds: b() }),
      saveLayout: (name: string) => {
        const u = usable(b());
        const items: LayoutItem[] = [...stateRef.current.wins]
          .sort((p, q) => p.z - q.z)
          .map((w) => ({
            id: w.id,
            x: w.rect.x / u.w,
            y: w.rect.y / u.h,
            w: w.rect.w / u.w,
            h: w.rect.h / u.h,
            minimized: w.minimized,
            maximized: w.maximized,
          }));
        const layout: SavedLayout = { id: Date.now().toString(36), name: name.trim(), items };
        setLayouts((prev) => {
          const next = [...prev, layout];
          writeLayouts(next);
          return next;
        });
      },
      applyLayout: (layout: SavedLayout) => dispatch({ type: "applyLayout", layout, bounds: b() }),
      deleteLayout: (id: string) =>
        setLayouts((prev) => {
          const next = prev.filter((l) => l.id !== id);
          writeLayouts(next);
          return next;
        }),
    };
  }, []);

  const visible = state.wins.filter((w) => !w.minimized);
  const topId = visible.length ? visible.reduce((m, w) => (w.z > m.z ? w : m)).id : null;

  return { wins: state.wins, topId, layouts, api };
}

export type WindowApi = ReturnType<typeof useWindowManager>["api"];

/* ── Hook: misura di un elemento ────────────────────────────────────── */

export function useElementSize(ref: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setSize((p) => (Math.abs(p.w - r.width) < 1 && Math.abs(p.h - r.height) < 1 ? p : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/* ── Aggancio ai bordi ──────────────────────────────────────────────── */

type Zone = "max" | "l" | "r" | "tl" | "tr" | "bl" | "br";

function snapZone(px: number, py: number, b: Size): Zone | null {
  const EDGE = 16;
  const CORNER = 90;
  const nearL = px <= EDGE;
  const nearR = px >= b.w - EDGE;
  const nearT = py <= EDGE;
  const nearB = py >= b.h - EDGE;
  if (!(nearL || nearR || nearT || nearB)) return null;
  if (nearL && (py <= CORNER || nearT)) return "tl";
  if (nearR && (py <= CORNER || nearT)) return "tr";
  if (nearL && (py >= b.h - CORNER || nearB)) return "bl";
  if (nearR && (py >= b.h - CORNER || nearB)) return "br";
  if (nearT && px > CORNER && px < b.w - CORNER) return "max";
  if (nearL) return "l";
  if (nearR) return "r";
  return null;
}

function zoneRect(z: Zone, b: Size): Rect {
  const u = usable(b);
  const hw = u.w / 2;
  const hh = u.h / 2;
  switch (z) {
    case "max":
      return { x: 0, y: 0, w: u.w, h: u.h };
    case "l":
      return { x: 0, y: 0, w: hw, h: u.h };
    case "r":
      return { x: hw, y: 0, w: hw, h: u.h };
    case "tl":
      return { x: 0, y: 0, w: hw, h: hh };
    case "tr":
      return { x: hw, y: 0, w: hw, h: hh };
    case "bl":
      return { x: 0, y: hh, w: hw, h: hh };
    case "br":
      return { x: hw, y: hh, w: hw, h: hh };
  }
}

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

function displayRect(w: WinState, bounds: Size, compact: boolean): Rect {
  if (compact || w.maximized) {
    const u = usable(bounds);
    return { x: 0, y: 0, w: u.w, h: u.h };
  }
  return w.rect;
}

/* Blocca la selezione del testo e fissa il cursore durante un'interazione. */
function lockPointer(cursor: string) {
  const prevSelect = document.body.style.userSelect;
  const prevCursor = document.body.style.cursor;
  document.body.style.userSelect = "none";
  document.body.style.cursor = cursor;
  return () => {
    document.body.style.userSelect = prevSelect;
    document.body.style.cursor = prevCursor;
  };
}

const WindowFrame = memo(function WindowFrame({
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

function TitleButton({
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

/* ── Dock: finestre aperte + disposizioni ───────────────────────────── */

function Dock({
  wins,
  topId,
  getMeta,
  api,
  layouts,
}: {
  wins: WinState[];
  topId: string | null;
  getMeta: (id: string) => WindowMeta;
  api: WindowApi;
  layouts: SavedLayout[];
}) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);

  const save = () => {
    const finalName = name.trim() || `Disposizione ${layouts.length + 1}`;
    api.saveLayout(finalName);
    setName("");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="neu-raised pointer-events-auto absolute bottom-2.5 left-1/2 z-[100000] flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-xl border border-[var(--jv-border)] bg-[color-mix(in_oklab,var(--jv-surface)_92%,transparent)] p-1 shadow-[0_10px_30px_rgba(15,23,42,0.18)] backdrop-blur-md"
      role="toolbar"
      aria-label="Finestre aperte"
    >
      {wins.map((w) => {
        const m = getMeta(w.id);
        const Icon = m.icon;
        const isTop = topId === w.id;
        return (
          <button
            key={w.id}
            type="button"
            title={isTop ? `${m.title} · clic per minimizzare` : m.title}
            onClick={() => (isTop ? api.minimize(w.id) : api.focus(w.id))}
            aria-pressed={isTop}
            className={cn(
              "relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
              isTop
                ? "bg-[var(--jv-cobalt)] text-white"
                : w.minimized
                  ? "text-[var(--jv-text-faint)] hover:bg-[var(--jv-inset)] hover:text-[var(--jv-ink)]"
                  : "text-[var(--jv-ink)] hover:bg-[var(--jv-inset)]",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="max-w-[120px] truncate">{m.title}</span>
            {w.minimized && (
              <span className="absolute bottom-0.5 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded-full bg-[var(--jv-steel)]" aria-hidden />
            )}
          </button>
        );
      })}

      <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--jv-border)]" aria-hidden />

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Disposizioni delle finestre"
            title="Disposizioni delle finestre"
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">Disposizioni</span>
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-72 p-3">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 text-[12px]"
              disabled={wins.every((w) => w.minimized)}
              onClick={() => {
                api.tile();
                setOpen(false);
              }}
            >
              Affianca
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 text-[12px]"
              disabled={wins.length === 0}
              onClick={() => {
                api.closeAll();
                setOpen(false);
              }}
            >
              Chiudi tutte
            </Button>
          </div>

          <p className="mt-3 text-[11px] font-medium text-[var(--jv-text-faint)]">Disposizioni salvate</p>
          {layouts.length === 0 ? (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--jv-text-dim)]">
              Nessuna ancora. Sistema le finestre come vuoi e salvale qui sotto: potrai riaprirle con un clic.
            </p>
          ) : (
            <ul className="mt-1.5 flex max-h-44 flex-col gap-0.5 overflow-y-auto">
              {layouts.map((l) => (
                <li key={l.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      api.applyLayout(l);
                      setOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-[var(--jv-ink)] outline-none transition-colors hover:bg-[var(--jv-inset)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                  >
                    <Check className="h-3 w-3 shrink-0 text-transparent group-hover:text-[var(--jv-cobalt)]" aria-hidden />
                    <span className="truncate">{l.name}</span>
                    <span className="jv-num ml-auto shrink-0 text-[11px] text-[var(--jv-text-faint)]">
                      {l.items.length} {l.items.length === 1 ? "finestra" : "finestre"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Elimina la disposizione ${l.name}`}
                    onClick={() => api.deleteLayout(l.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--jv-text-faint)] outline-none transition-colors hover:bg-[var(--jv-orange-soft)] hover:text-[var(--jv-amber-ink)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (wins.length > 0) save();
            }}
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome della disposizione"
              aria-label="Nome della disposizione"
              maxLength={40}
              className="h-8 text-[12.5px]"
            />
            <Button type="submit" size="sm" disabled={wins.length === 0} className="shrink-0 text-[12px]">
              Salva
            </Button>
          </form>
          {wins.length === 0 && (
            <p className="mt-1.5 text-[11.5px] text-[var(--jv-text-faint)]">Apri almeno una finestra per salvarne la disposizione.</p>
          )}
        </PopoverContent>
      </Popover>
    </motion.div>
  );
}

/* ── Strato desktop ─────────────────────────────────────────────────── */

export function WindowLayer({
  wins,
  topId,
  bounds,
  layouts,
  api,
  getMeta,
  renderBody,
}: {
  wins: WinState[];
  topId: string | null;
  bounds: Size;
  layouts: SavedLayout[];
  api: WindowApi;
  getMeta: (id: string) => WindowMeta;
  renderBody: (id: string) => ReactNode;
}) {
  const [snap, setSnap] = useState<Rect | null>(null);
  const onSnapPreview = useCallback((r: Rect | null) => setSnap(r), []);
  const compact = bounds.w > 0 && bounds.w < COMPACT_BELOW;
  /* In modalità compatta, se tutte sono minimizzate non resta nulla a schermo. */
  const showDock = wins.length > 0 || layouts.length > 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <AnimatePresence>
        {wins.map((w) => (
          <WindowFrame
            key={w.id}
            win={w}
            bounds={bounds}
            compact={compact}
            focused={topId === w.id}
            meta={getMeta(w.id)}
            api={api}
            onSnapPreview={onSnapPreview}
          >
            {renderBody(w.id)}
          </WindowFrame>
        ))}
      </AnimatePresence>

      {/* anteprima dell'aggancio mentre si trascina verso un bordo */}
      <AnimatePresence>
        {snap && (
          <motion.div
            key="snap"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute rounded-xl border-2 border-dashed border-[var(--jv-cobalt-bright)] bg-[var(--jv-ice-soft)]"
            style={{ left: snap.x + 4, top: snap.y + 4, width: snap.w - 8, height: snap.h - 8, zIndex: 99999 }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDock && (
          <Dock key="dock" wins={wins} topId={topId} getMeta={getMeta} api={api} layouts={layouts} />
        )}
      </AnimatePresence>
    </div>
  );
}
