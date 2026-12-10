/* Disposizioni salvate (localStorage, solo su richiesta). */

/* ── Disposizioni salvate (localStorage, solo su richiesta) ─────────── */

export type LayoutItem = { id: string; x: number; y: number; w: number; h: number; minimized: boolean; maximized: boolean };
export type SavedLayout = { id: string; name: string; items: LayoutItem[] };

const LAYOUTS_KEY = "jarvis.window-layouts.v1";

export function readLayouts(): SavedLayout[] {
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

export function writeLayouts(layouts: SavedLayout[]) {
  try {
    window.localStorage.setItem(LAYOUTS_KEY, JSON.stringify(layouts));
  } catch {
    /* quota piena o storage disattivato: la disposizione resta valida in sessione */
  }
}

