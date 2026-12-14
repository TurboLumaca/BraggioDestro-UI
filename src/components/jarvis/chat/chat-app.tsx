"use client";

import Link from "next/link";
import { Map as MapIcon } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AREA_LABEL, type Area, type Bubble, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { ALL_TAG_IDS, financeFrameForTags } from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { takePendingPrompt } from "@/lib/jarvis/controllers/pending-prompt";
import { collectBubbles, countUserMessages } from "@/lib/jarvis/models/chat-model";
import { cn } from "@/lib/utils";
import { ActionSidePane, type WindowEntry } from "./action-side-pane";
import { AreaSidebar, AreaTabs } from "./area-sidebar";
import { Composer } from "./composer";
import { PromptPill } from "./prompt-pill";
import { SUGGESTIONS } from "./suggestions";
import { THEME_CLASS, useTheme } from "./theme";
import { Thread } from "./thread";
import { useChat } from "./use-chat";

const TOTAL_FIN = financeFrameForTags(ALL_TAG_IDS);

/*
  Schermata dell'amministratore (Design 1A · Split-Pane Persistente):
  quattro chat separate per area nella barra laterale; attesa indipendente
  per area (pendingByArea) e allegati inoltrati dalla mappa. Le azioni eseguite
  si aprono nel pannello destro a tab senza coprire la cronologia, e il
  pannello collassa automaticamente quando non ci sono schede aperte.
*/
export function ChatApp() {
  const { messagesByArea, hydrated, pendingByArea, send, patchBubble, resetDemo } = useChat();
  const [area, setArea] = useState<Area>("soldi");
  const pending = pendingByArea[area];
  const messages = useMemo(() => messagesByArea[area] ?? [], [messagesByArea, area]);
  const [draft, setDraft] = useState("");
  const [windows, setWindows] = useState<WindowEntry[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const slotRef = useRef(0);
  const { theme } = useTheme();

  /* Domanda lasciata dalla barra della mappa (testo + eventuali allegati): parte appena la cronologia è pronta. */
  const pickedUp = useRef(false);
  useEffect(() => {
    if (!hydrated || pickedUp.current) return;
    pickedUp.current = true;
    const p = takePendingPrompt();
    if (!p) return;
    const raf = requestAnimationFrame(() => {
      setArea(p.area);
      void send(p.text, p.area, p.files ?? []);
    });
    return () => cancelAnimationFrame(raf);
  }, [hydrated, send]);

  const counts = useMemo(() => countUserMessages(messagesByArea), [messagesByArea]);
  const allBubbles = useMemo(() => collectBubbles(messagesByArea), [messagesByArea]);

  const openBubble = useCallback((bubble: Bubble, origin: DOMRect | null = null) => {
    setWindows((ws) => {
      const existing = ws.find((w) => w.bubble.id === bubble.id);
      if (existing) return ws;
      return [...ws, { bubble, origin, slot: slotRef.current++ }];
    });
    setActiveWindowId(bubble.id);
  }, []);

  const openMany = useCallback((bubbles: Bubble[]) => {
    if (bubbles.length === 0) return;
    setWindows((ws) => {
      const fresh = bubbles.filter((b) => !ws.some((w) => w.bubble.id === b.id));
      const opened = fresh.map((bubble) => ({
        bubble,
        origin: null,
        slot: slotRef.current++,
      }));
      return [...ws, ...opened];
    });
    setActiveWindowId(bubbles[0].id);
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows((ws) => {
      const next = ws.filter((w) => w.bubble.id !== id);
      setActiveWindowId((cur) => (cur === id ? (next[next.length - 1]?.bubble.id ?? null) : cur));
      return next;
    });
  }, []);

  const closeAllWindows = useCallback(() => {
    setWindows([]);
    setActiveWindowId(null);
  }, []);

  const sendMain = (text: string, files: LocalAttachment[]) => {
    void send(text, area, files);
  };

  const resolveBubble = useCallback(
    (b: Bubble) => allBubbles.find((x) => x.id === b.id) ?? b,
    [allBubbles],
  );

  const suggestions = SUGGESTIONS[area];
  const areaPill =
    area === "soldi"
      ? `Margine libero: ${fmtEUR(TOTAL_FIN.margineLibero)}`
      : `${counts[area] ?? 0} ${counts[area] === 1 ? "richiesta" : "richieste"}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(THEME_CLASS[theme], "flex h-dvh flex-col overflow-hidden bg-[var(--jv-bg)] text-[var(--jv-ink)]")}>
        <motion.div
          className="origin-left"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="jv-stripe" style={{ ["--u" as string]: "0.3px" }} aria-hidden />
        </motion.div>

        <div className="flex min-h-0 flex-1">
          <AreaSidebar area={area} onSelect={setArea} counts={counts} onReset={() => void resetDemo()} />

          <div className="flex min-w-0 flex-1 flex-col">
            <AreaTabs area={area} onSelect={setArea} />

            {/* Header contestuale dell'area attiva */}
            <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--jv-border)] px-4 md:px-8">
              <div className="flex min-w-0 items-center gap-2.5">
                <h1 className="truncate font-display text-[16px] font-semibold tracking-tight text-[var(--jv-ink)]">
                  {AREA_LABEL[area]}
                </h1>
                <span className="neu-inset jv-num hidden rounded-full bg-[var(--jv-inset)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--jv-cobalt)] sm:inline-block">
                  {areaPill}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                {windows.length > 0 && (
                  <span className="hidden text-[12px] text-[var(--jv-text-faint)] lg:inline">
                    {windows.length === 1 ? "1 scheda aperta a destra" : `${windows.length} schede aperte a destra`}
                  </span>
                )}
                <Link
                  href="/mappa"
                  className="neu-raised inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-[var(--jv-text-dim)] outline-none transition-colors hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                >
                  <MapIcon className="size-3.5" aria-hidden />
                  <span>Vista a mappa</span>
                </Link>
              </div>
            </header>

            <div className="flex min-h-0 flex-1">
              <main className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={`Chat con Braggio Destro, area ${AREA_LABEL[area]}`}>
                <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite" aria-relevant="additions">
                  <Thread
                    messages={messages}
                    pending={pending}
                    hydrated={hydrated}
                    activeBubbleId={activeWindowId}
                    onOpenBubble={openBubble}
                    onOpenAll={openMany}
                  />
                </div>

                <div className="shrink-0 px-4 pt-1 pb-4 md:px-6">
                  <div className="mx-auto max-w-[920px] space-y-2.5">
                    {suggestions && draft.length === 0 && (
                      <div className="flex flex-wrap gap-2" aria-label="Richieste di esempio">
                        {suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setDraft(s)}
                            className="neu-raised max-w-full truncate rounded-full bg-[var(--jv-inset)] px-3 py-1.5 text-[12.5px] text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-ice-soft)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                    <PromptPill pending={pending}>
                      <Composer
                        className="bg-transparent shadow-none"
                        area={area}
                        pending={pending}
                        value={draft}
                        onChange={setDraft}
                        onSend={sendMain}
                        disabled={pending || !hydrated}
                        placeholder={`Scrivi a Braggio Destro su ${AREA_LABEL[area]}`}
                      />
                    </PromptPill>
                  </div>
                </div>
              </main>

              <ActionSidePane
                windows={windows}
                activeId={activeWindowId}
                resolve={resolveBubble}
                onSelect={setActiveWindowId}
                onClose={closeWindow}
                onCloseAll={closeAllWindows}
                onPatch={patchBubble}
              />
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
