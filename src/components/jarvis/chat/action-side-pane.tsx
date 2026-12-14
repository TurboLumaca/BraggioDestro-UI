"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AREA_LABEL, type Area, type Bubble } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { BookingView } from "./booking-view";
import { bubbleHeading } from "./bubble-card";
import { NoteView } from "./note-view";

export interface WindowEntry {
  bubble: Bubble;
  origin: DOMRect | null;
  slot: number;
}

const MAP_TARGET_BY_AREA: Record<Area, string> = {
  soldi: "soldi",
  collaboratori: "ufficio",
  riunioni: "riunioni",
  progetti: "progetti",
};

/* Il Sheet di Radix va in un portale fuori dal contenitore "lg:hidden":
   la classe non lo nasconde, quindi su desktop si apriva sopra il pannello.
   Si monta solo sotto i 1024 px. */
const NARROW = "(max-width: 1023px)";
function subscribeNarrow(cb: () => void) {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useNarrow() {
  return useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
}

export interface ActionSidePaneProps {
  windows: WindowEntry[];
  activeId: string | null;
  resolve: (bubble: Bubble) => Bubble;
  onSelect: (bubbleId: string) => void;
  onClose: (bubbleId: string) => void;
  onCloseAll: () => void;
  onPatch: (bubbleId: string, patch: Partial<Bubble["preview"]>) => void;
}

/*
  Pannello laterale destro (Design 1A · Split-Pane Persistente):
  affianca le schede aperte dalla chat con tab multiple senza coprire la
  conversazione. Si richiude del tutto a 0 schede e su schermi piccoli
  scivola come Sheet.
*/
export function ActionSidePane({
  windows,
  activeId,
  resolve,
  onSelect,
  onClose,
  onCloseAll,
  onPatch,
}: ActionSidePaneProps) {
  const narrow = useNarrow();
  if (windows.length === 0) return null;

  const activeEntry = windows.find((w) => w.bubble.id === activeId) ?? windows[windows.length - 1];
  const activeBubble = resolve(activeEntry.bubble);
  const heading = bubbleHeading(activeBubble);
  const mapTarget = MAP_TARGET_BY_AREA[activeBubble.area] ?? "soldi";

  const body = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Barra tab delle schede aperte */}
      <div className="shrink-0 border-b border-[var(--jv-border)] px-4 pt-3 pb-2.5">
        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Schede operative aperte"
            className="neu-inset flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-[var(--jv-inset)] p-1"
          >
            {windows.map((w) => {
              const b = resolve(w.bubble);
              const h = bubbleHeading(b);
              const isActive = b.id === activeBubble.id;
              return (
                <div
                  key={b.id}
                  role="tab"
                  aria-selected={isActive}
                  className={cn(
                    "group flex min-w-0 max-w-[210px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors",
                    isActive
                      ? "neu-raised bg-[var(--jv-surface)] text-[var(--jv-cobalt)]"
                      : "text-[var(--jv-text-dim)] hover:text-[var(--jv-ink)]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(b.id)}
                    className="min-w-0 flex-1 truncate text-left outline-none focus-visible:underline"
                    title={h.title}
                  >
                    {h.title}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose(b.id);
                    }}
                    aria-label={`Chiudi ${h.title}`}
                    className="rounded p-0.5 text-[var(--jv-text-faint)] outline-none transition-colors hover:bg-[var(--jv-slate)] hover:text-[var(--jv-ink)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>
          {windows.length > 1 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onCloseAll}
              className="shrink-0 text-[11.5px]"
              aria-label="Chiudi tutte le schede"
            >
              Chiudi tutte
            </Button>
          )}
        </div>
      </div>

      {/* Intestazione della scheda attiva */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--jv-border)] px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="jv-label text-[10.5px] uppercase tracking-wider">{heading.kind}</p>
          <h2 className="mt-0.5 truncate font-display text-[16px] font-semibold tracking-tight text-[var(--jv-ink)]">
            {heading.title}
          </h2>
          <div className="jv-num mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--jv-text-dim)]">
            <span>{heading.meta}</span>
            <Badge variant="neutral">{AREA_LABEL[activeBubble.area]}</Badge>
          </div>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={() => onClose(activeBubble.id)}
          aria-label="Chiudi scheda attiva"
          className="size-8 shrink-0 rounded-full"
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>

      {/* Contenuto operativo (BookingView / NoteView) */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {activeBubble.kind === "booking" ? (
          <BookingView bubble={activeBubble} onChanged={(patch) => onPatch(activeBubble.id, patch)} />
        ) : (
          <NoteView bubble={activeBubble} onChanged={(patch) => onPatch(activeBubble.id, patch)} />
        )}
      </div>

      {/* Footer ponte verso Mappa */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--jv-border)] px-5 py-3">
        <span className="text-[11.5px] text-[var(--jv-text-faint)]">
          {windows.length === 1 ? "1 scheda aperta" : `${windows.length} schede aperte`}
        </span>
        <Link
          href={`/mappa?open=${mapTarget}`}
          className="neu-raised inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-[var(--jv-cobalt)] outline-none transition-colors hover:text-[var(--jv-cobalt-bright)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
        >
          Apri in {AREA_LABEL[activeBubble.area]}
          <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: Split-Pane Persistente a destra */}
      <aside
        aria-label="Pannello schede operative"
        className="neu-side hidden min-h-0 w-[440px] shrink-0 flex-col border-l border-[var(--jv-border)] bg-[var(--jv-surface)] lg:flex xl:w-[520px]"
      >
        {body}
      </aside>

      {/* Mobile / Tablet (<1024px): Sheet */}
      {narrow && (
        <Sheet open={windows.length > 0} onOpenChange={(open) => !open && onCloseAll()}>
          <SheetContent side="right" className="flex w-full max-w-[460px] flex-col p-0 sm:max-w-[460px]">
            <SheetHeader className="sr-only">
              <SheetTitle>{heading.title}</SheetTitle>
            </SheetHeader>
            {body}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
