"use client";

import { LayoutPanelLeft } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AREA_LABEL, type Area, type Bubble, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { AreaSidebar, AreaTabs } from "./area-sidebar";
import { BubbleOrb } from "./bubble-card";
import { ChatWindows, type WindowEntry } from "./chat-windows";
import { Composer } from "./composer";
import { PromptPill } from "./prompt-pill";
import { SUGGESTIONS } from "./suggestions";
import { Thread } from "./thread";
import { takePendingPrompt } from "@/lib/jarvis/controllers/pending-prompt";
import { collectBubbles, countUserMessages } from "@/lib/jarvis/models/chat-model";
import { THEME_CLASS, useTheme } from "./theme";
import { useChat } from "./use-chat";
import { cn } from "@/lib/utils";

/*
  Schermata dell'amministratore: quattro chat separate per area (Soldi,
  Collaboratori, Riunioni, Progetti). La barra laterale o il selettore nella
  barra scelgono l'area; le azioni eseguite compaiono come sfere apribili in
  finestre, mentre la barra per scrivere resta sempre disponibile.
*/
function snapshotCounts(byArea: Partial<Record<Area, unknown[]>>): Partial<Record<Area, number>> {
  const out: Partial<Record<Area, number>> = {};
  for (const [a, list] of Object.entries(byArea)) out[a as Area] = list?.length ?? 0;
  return out;
}

export function ChatApp() {
  const { messagesByArea, hydrated, pendingByArea, send, patchBubble, resetDemo } = useChat();
  const [area, setArea] = useState<Area>("soldi");
  /* Attesa della sola area visibile: le altre chat restano libere. */
  const pending = pendingByArea[area];
  const messages = useMemo(() => messagesByArea[area] ?? [], [messagesByArea, area]);
  const [draft, setDraft] = useState("");
  const [windows, setWindows] = useState<WindowEntry[]>([]);
  /* Messaggi di ogni area quando si è aperta la prima finestra: la risposta nuova
     si legge sopra la barra, anche se nel frattempo si cambia area. */
  const [baseCounts, setBaseCounts] = useState<Partial<Record<Area, number>>>({});
  const slotRef = useRef(0);
  const { theme } = useTheme();

  /* Domanda lasciata dalla barra della mappa: parte appena la cronologia è pronta. */
  const pickedUp = useRef(false);
  useEffect(() => {
    if (!hydrated || pickedUp.current) return;
    pickedUp.current = true;
    const p = takePendingPrompt();
    if (!p) return;
    /* Fuori dal corpo dell'effetto: evita un rendering a cascata. */
    const raf = requestAnimationFrame(() => {
      setArea(p.area);
      void send(p.text, p.area, p.files);
    });
    return () => cancelAnimationFrame(raf);
  }, [hydrated, send]);

  const counts = useMemo(() => countUserMessages(messagesByArea), [messagesByArea]);
  const allBubbles = useMemo(() => collectBubbles(messagesByArea), [messagesByArea]);

  const openBubble = useCallback(
    (bubble: Bubble, origin: DOMRect | null) => {
      if (windows.length === 0) setBaseCounts(snapshotCounts(messagesByArea));
      setWindows((ws) => {
        const existing = ws.find((w) => w.bubble.id === bubble.id);
        /* Già aperta: la porto davanti invece di duplicarla. */
        if (existing) return [...ws.filter((w) => w !== existing), existing];
        return [...ws, { bubble, origin, slot: slotRef.current++ }];
      });
    },
    [messagesByArea, windows.length],
  );
  /* «Apri tutte»: le bolle di una stessa risposta si aprono una accanto all'altra. */
  const openMany = useCallback(
    (bubbles: Bubble[]) => {
      if (windows.length === 0) setBaseCounts(snapshotCounts(messagesByArea));
      setWindows((ws) => {
        const fresh = bubbles.filter((b) => !ws.some((w) => w.bubble.id === b.id));
        const opened = fresh.map((bubble, index) => ({
          bubble,
          origin: document
            .querySelector<HTMLElement>(`[data-orb-id="${CSS.escape(bubble.id)}"]`)
            ?.getBoundingClientRect() ?? null,
          slot: slotRef.current++,
          tile: { index, count: fresh.length },
        }));
        /* Quelle già aperte tornano davanti insieme alle nuove. */
        const keep = ws.filter((w) => !bubbles.some((b) => b.id === w.bubble.id));
        const already = ws.filter((w) => bubbles.some((b) => b.id === w.bubble.id));
        return [...keep, ...already, ...opened];
      });
    },
    [messagesByArea, windows.length],
  );
  const focusWindow = useCallback(
    (id: string) =>
      setWindows((ws) => {
        const w = ws.find((x) => x.bubble.id === id);
        return w ? [...ws.filter((x) => x !== w), w] : ws;
      }),
    [],
  );
  const closedWindow = useCallback(
    (id: string) => setWindows((ws) => ws.filter((w) => w.bubble.id !== id)),
    [],
  );

  const sendMain = (text: string, files: LocalAttachment[]) => {
    void send(text, area, files);
  };

  /* Le finestre mostrano la bolla aggiornata (annullata, nota eliminata) senza richiudersi. */
  const resolveBubble = useCallback(
    (b: Bubble) => allBubbles.find((x) => x.id === b.id) ?? b,
    [allBubbles],
  );

  /* Con delle finestre aperte la cronologia è coperta: l'ultima risposta si legge qui. */
  const reply = useMemo(() => {
    if (windows.length === 0) return null;
    const last = messages.slice(baseCounts[area] ?? 0).reverse().find((m) => m.role === "assistant");
    return last && last.role === "assistant" ? last : null;
  }, [messages, windows.length, baseCounts, area]);

  const suggestions = SUGGESTIONS[area];

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(THEME_CLASS[theme], "flex h-dvh flex-col overflow-hidden bg-[var(--jv-bg)] text-[var(--jv-ink)]")}>
        {/* Accensione: il filetto si traccia da sinistra, poi entrano le voci della barra laterale. */}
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

            <main className="flex min-h-0 flex-1 flex-col" aria-label="Chat con Jarvis">
              <h1 className="sr-only">Chat con Jarvis, area {AREA_LABEL[area]}</h1>
              <div className="relative min-h-0 flex-1">
                <div className="h-full overflow-y-auto" aria-live="polite" aria-relevant="additions">
                  <Thread messages={messages} pending={pending} hydrated={hydrated} onOpenBubble={openBubble} onOpenAll={openMany} />
                </div>
                <ChatWindows
                  windows={windows}
                  resolve={resolveBubble}
                  onClosed={closedWindow}
                  onFocus={focusWindow}
                  onPatch={patchBubble}
                />
              </div>

              <div className="shrink-0 px-4 pt-1 pb-4 md:px-6">
                <div className="mx-auto max-w-[960px] space-y-2.5">
                  {reply && (
                    <motion.div
                      key={reply.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="neu-inset flex items-center gap-3 rounded-xl bg-[var(--jv-inset)] px-3 py-2"
                    >
                      <p className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-[1.45] text-[var(--jv-ink)]">
                        {reply.text}
                      </p>
                      {reply.bubbles.length > 1 && (
                        <Button type="button" size="sm" variant="outline" onClick={() => openMany(reply.bubbles)}>
                          <LayoutPanelLeft aria-hidden />
                          Apri tutte
                        </Button>
                      )}
                      {reply.bubbles.length > 0 && (
                        <div className="flex shrink-0 gap-2">
                          {reply.bubbles.map((b, i) => (
                            <BubbleOrb key={b.id} bubble={b} size="sm" seed={i + 3} onOpen={openBubble} />
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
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
                    {/* The wrapped composer must not paint its own surface — the light
                        layers between the pill background and the content. */}
                    <Composer
                      className="bg-transparent shadow-none"
                      area={area}
                      onAreaChange={setArea}
                      pending={pending}
                      value={draft}
                      onChange={setDraft}
                      onSend={sendMain}
                      disabled={pending || !hydrated}
                      placeholder={`Scrivi a Jarvis su ${AREA_LABEL[area]}`}
                    />
                  </PromptPill>
                </div>
              </div>
            </main>
          </div>
        </div>

      </div>
    </MotionConfig>
  );
}
