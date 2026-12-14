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
import { reducer, initialState } from "./state";
import { DEFAULT_LAYOUTS_KEY, readLayouts, writeLayouts, type LayoutItem, type SavedLayout } from "./layouts-storage";

/* ── Hook: stato delle finestre + azioni stabili ────────────────────── */

export interface WindowManagerOptions {
  /** Chiave localStorage delle disposizioni: mappa e chat tengono le loro. */
  layoutsKey?: string;
  /** Finestre che si possono ancora aprire: una disposizione salvata salta le altre. */
  accepts?: (id: string) => boolean;
}

export function useWindowManager(bounds: Size, { layoutsKey = DEFAULT_LAYOUTS_KEY, accepts }: WindowManagerOptions = {}) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [layouts, setLayoutsState] = useState<SavedLayout[]>([]);

  /* Le azioni leggono le misure correnti da un ref, così restano stabili. */
  const boundsRef = useRef<Size>(bounds);
  const stateRef = useRef(state);
  const layoutsRef = useRef(layouts);
  const optsRef = useRef({ layoutsKey, accepts });
  useEffect(() => {
    boundsRef.current = bounds;
    stateRef.current = state;
    layoutsRef.current = layouts;
    optsRef.current = { layoutsKey, accepts };
  });

  useEffect(() => {
    const raf = requestAnimationFrame(() => setLayoutsState(readLayouts(layoutsKey)));
    return () => cancelAnimationFrame(raf);
  }, [layoutsKey]);

  /* Cambio di misura della scena (es. si apre l'assistente): le finestre rientrano. */
  useEffect(() => {
    if (bounds.w > 0 && bounds.h > 0) dispatch({ type: "clamp", bounds });
  }, [bounds]);

  const api = useMemo(() => {
    const b = (): Size => {
      const cur = boundsRef.current;
      return cur.w > 0 && cur.h > 0 ? cur : { w: 1000, h: 700 };
    };
    /* Il salvataggio sta fuori dall'aggiornamento di stato, che deve restare puro. */
    const setLayouts = (next: SavedLayout[]) => {
      layoutsRef.current = next;
      setLayoutsState(next);
      writeLayouts(next, optsRef.current.layoutsKey);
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
        setLayouts([...layoutsRef.current, layout]);
      },
      applyLayout: (layout: SavedLayout) => {
        const ok = optsRef.current.accepts;
        const items = ok ? layout.items.filter((it) => ok(it.id)) : layout.items;
        dispatch({ type: "applyLayout", layout: { ...layout, items }, bounds: b() });
      },
      deleteLayout: (id: string) => setLayouts(layoutsRef.current.filter((l) => l.id !== id)),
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

