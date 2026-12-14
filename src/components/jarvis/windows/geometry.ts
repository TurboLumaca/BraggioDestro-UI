"use client";

/* Geometria delle finestre e aggancio ai bordi: funzioni pure, senza React. */

export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

export const MIN_W = 300;
export const MIN_H = 220;
export const DOCK_SPACE = 188; /* colonna a destra lasciata libera alla dock (w-44 + right-3, window-dock.tsx) */
export const COMPACT_BELOW = 640; /* sotto questa larghezza: una finestra a pieno schermo */
export const KEEP_VISIBLE = 96; /* porzione di barra che deve restare raggiungibile */
export const TITLEBAR_H = 40;

export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/* Area utile: la scena meno la colonna della dock a destra. In modalità
   compatta la finestra occupa tutta la scena e la dock le sta sopra. */
export const usable = (b: Size): Size => ({
  w: b.w < COMPACT_BELOW ? b.w : Math.max(b.w - DOCK_SPACE, MIN_W),
  h: b.h,
});

export function fitRect(r: Rect, b: Size): Rect {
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

export type RatioId = (typeof RATIOS)[number]["id"];


/* ── Aggancio ai bordi ──────────────────────────────────────────────── */

export type Zone = "max" | "l" | "r" | "tl" | "tr" | "bl" | "br";

export function snapZone(px: number, py: number, b: Size): Zone | null {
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

export function zoneRect(z: Zone, b: Size): Rect {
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

