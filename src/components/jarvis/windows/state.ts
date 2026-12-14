/* Stato delle finestre: reducer puro (apri, chiudi, sposta, ridimensiona…). */

import {
  MIN_H,
  MIN_W,
  RATIOS,
  clamp,
  fitRect,
  usable,
  type Rect,
  type RatioId,
  type Size,
} from "./geometry";
import type { SavedLayout } from "./layouts-storage";

/* ── Stato ──────────────────────────────────────────────────────────── */

export type WinState = {
  id: string;
  rect: Rect; /* rettangolo "normale" (quello da ripristinare se ingrandita) */
  z: number;
  minimized: boolean;
  maximized: boolean;
  ratio: RatioId;
};

export type State = { wins: WinState[]; zTop: number };

export type Action =
  | { type: "open"; id: string; bounds: Size }
  | { type: "focus"; id: string }
  | { type: "close"; id: string }
  | { type: "closeAll" }
  | { type: "minimize"; id: string }
  | { type: "minimizeAll" }
  | { type: "toggleMax"; id: string }
  | { type: "maximize"; id: string; restore: Rect }
  | { type: "setRect"; id: string; rect: Rect }
  | { type: "setRatio"; id: string; ratio: RatioId; bounds: Size }
  | { type: "tile"; bounds: Size }
  | { type: "applyLayout"; layout: SavedLayout; bounds: Size }
  | { type: "clamp"; bounds: Size };

export const initialState: State = { wins: [], zTop: 10 };

export function ratioValue(id: RatioId) {
  return RATIOS.find((r) => r.id === id)?.value ?? null;
}

export function reducer(s: State, a: Action): State {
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
    case "minimizeAll":
      return { ...s, wins: s.wins.map((w) => ({ ...w, minimized: true })) };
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

