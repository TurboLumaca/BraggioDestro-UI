"use client";

import { AnimatePresence, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TopBar } from "@/components/jarvis/topbar";
import { AREAS, AREA_LABEL, type Area, type Bubble, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { AreaSidebar, AreaTabs } from "./area-sidebar";
import { BubbleOverlay } from "./bubble-overlay";
import { ChatPalette } from "./chat-palette";
import { Composer } from "./composer";
import { SUGGESTIONS } from "./suggestions";
import { Thread } from "./thread";
import { useChat } from "./use-chat";

interface OverlayState {
  bubble: Bubble;
  origin: DOMRect | null;
  /** Quanti messaggi c'erano all'apertura: la striscia mostra solo i nuovi. */
  fromCount: number;
}

/*
  Schermata dell'amministratore: una chat unica con tutta la cronologia.
  La barra laterale sceglie l'area (il contesto del prossimo messaggio), le
  azioni eseguite compaiono come bolle che si ingrandiscono a richiesta.
*/
export function ChatApp() {
  const { messages, hydrated, pending, send, patchBubble, resetDemo } = useChat();
  const [area, setArea] = useState<Area>("soldi");
  const [draft, setDraft] = useState("");
  const [overlay, setOverlay] = useState<OverlayState | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  /* Ctrl+K o Cmd+K apre la ricerca. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts = useMemo(() => {
    const c = Object.fromEntries(AREAS.map((a) => [a.id, 0])) as Record<Area, number>;
    for (const m of messages) if (m.role === "user") c[m.area] += 1;
    return c;
  }, [messages]);

  const allBubbles = useMemo(
    () => messages.flatMap((m) => (m.role === "assistant" ? m.bubbles : [])).reverse(),
    [messages],
  );

  const openBubble = useCallback(
    (bubble: Bubble, origin: DOMRect | null) => setOverlay({ bubble, origin, fromCount: messages.length }),
    [messages.length],
  );
  const close = useCallback(() => setOverlay(null), []);

  const sendMain = (text: string, files: LocalAttachment[]) => {
    void send(text, area, files);
  };

  const sendFromOverlay = (text: string, files: LocalAttachment[]) => {
    if (overlay) void send(text, overlay.bubble.area, files);
  };

  /* L'overlay mostra la bolla aggiornata (annullata, nota eliminata) senza richiuderla. */
  const liveBubble = useMemo(() => {
    if (!overlay) return null;
    return allBubbles.find((b) => b.id === overlay.bubble.id) ?? overlay.bubble;
  }, [allBubbles, overlay]);

  const suggestions = SUGGESTIONS[area];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col overflow-hidden bg-[var(--jv-bg)] text-[var(--jv-ink)]">
        <div className="jv-stripe" style={{ ["--u" as string]: "0.3px" }} aria-hidden />
        {/* Con la vista aperta lo sfondo non riceve focus né click (inert). */}
        <div className="flex min-h-0 flex-1" inert={overlay ? true : undefined}>
          <AreaSidebar area={area} onSelect={setArea} counts={counts} onReset={() => void resetDemo()} />

          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar
              onOpenPalette={() => setPaletteOpen(true)}
              placeholder="Cerca un'area, una prenotazione o una nota"
            />
            <AreaTabs area={area} onSelect={setArea} />

            <main className="flex min-h-0 flex-1 flex-col" aria-label="Chat con Jarvis">
              <h1 className="sr-only">Chat con Jarvis, area {AREA_LABEL[area]}</h1>
              <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite" aria-relevant="additions">
                <Thread messages={messages} pending={pending} hydrated={hydrated} onOpenBubble={openBubble} />
              </div>

              <div className="shrink-0 px-4 pt-1 pb-4 md:px-6">
                <div className="mx-auto max-w-[760px] space-y-2.5">
                  {suggestions && draft.length === 0 && (
                    <div className="flex flex-wrap gap-2" aria-label="Richieste di esempio">
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setDraft(s)}
                          className="max-w-full truncate rounded-full bg-[var(--jv-inset)] px-3 py-1.5 text-[12.5px] text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-ice-soft)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  <Composer
                    area={area}
                    value={draft}
                    onChange={setDraft}
                    onSend={sendMain}
                    disabled={pending || !hydrated}
                    placeholder={`Scrivi a Jarvis su ${AREA_LABEL[area]}`}
                  />
                </div>
              </div>
            </main>
          </div>
        </div>

        <ChatPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          bubbles={allBubbles}
          onGoArea={setArea}
          onFill={(text, a) => {
            setArea(a);
            setDraft(text);
          }}
          onOpenBubble={(b) => openBubble(b, null)}
        />

        <AnimatePresence>
          {overlay && liveBubble && (
            <BubbleOverlay
              key="overlay"
              bubble={liveBubble}
              origin={overlay.origin}
              recent={messages.slice(overlay.fromCount)}
              pending={pending}
              onClose={close}
              onSend={sendFromOverlay}
              onOpenOther={(b) => setOverlay((o) => (o ? { ...o, bubble: b, origin: null } : o))}
              onPatch={patchBubble}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
