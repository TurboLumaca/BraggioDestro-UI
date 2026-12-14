"use client";

import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  usable,
  type Rect,
  type RatioId,
  type Size,
} from "./geometry";
import type { LayoutItem } from "./layouts-storage";
import { reducer, initialState } from "./state";
import { readLayouts, writeLayouts, type SavedLayout } from "./layouts-storage";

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
      minimizeAll: () => dispatch({ type: "minimizeAll" }),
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

