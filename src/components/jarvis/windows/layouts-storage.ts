/* ── Disposizioni salvate (localStorage, solo su richiesta) ─────────── */

export type LayoutItem = { id: string; x: number; y: number; w: number; h: number; minimized: boolean; maximized: boolean };
export type SavedLayout = { id: string; name: string; items: LayoutItem[] };

export const DEFAULT_LAYOUTS_KEY = "jarvis.window-layouts.v1";

const isFrac = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= -1 && v <= 2;

/* Un elemento salvato a mano o da una versione vecchia non deve rompere la scena. */
function isItem(it: unknown): it is LayoutItem {
  if (!it || typeof it !== "object") return false;
  const o = it as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    isFrac(o.x) &&
    isFrac(o.y) &&
    isFrac(o.w) &&
    isFrac(o.h) &&
    (o.w as number) > 0 &&
    (o.h as number) > 0 &&
    typeof o.minimized === "boolean" &&
    typeof o.maximized === "boolean"
  );
}

export function readLayouts(key = DEFAULT_LAYOUTS_KEY): SavedLayout[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((l): SavedLayout[] => {
      if (!l || typeof l.id !== "string" || typeof l.name !== "string" || !Array.isArray(l.items)) return [];
      const items = (l.items as unknown[]).filter(isItem);
      return items.length ? [{ id: l.id, name: l.name, items }] : [];
    });
  } catch {
    return [];
  }
}

export function writeLayouts(layouts: SavedLayout[], key = DEFAULT_LAYOUTS_KEY) {
  try {
    window.localStorage.setItem(key, JSON.stringify(layouts));
  } catch {
    /* quota piena o storage disattivato: la disposizione resta valida in sessione */
  }
}

