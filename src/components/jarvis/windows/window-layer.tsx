"use client";

import { useCallback, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { COMPACT_BELOW, type Rect, type Size } from "./geometry";
import { type WinState } from "./state";
import type { SavedLayout } from "./layouts-storage";
import type { WindowApi } from "./use-window-manager";
import { WindowFrame, type WindowMeta } from "./window-frame";
import { Dock } from "./window-dock";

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
  /* La dock serve anche senza finestre aperte, se ci sono disposizioni salvate da applicare. */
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
