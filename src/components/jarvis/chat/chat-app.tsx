"use client";

import { Armchair, LayoutPanelLeft, NotebookPen } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AREA_LABEL, type Area, type Bubble, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { AreaSidebar, AreaTabs } from "./area-sidebar";
import { WindowLayer, useElementSize, useWindowManager, type WindowMeta } from "@/components/jarvis/windows";
import { BookingView } from "./booking-view";
import { BubbleOrb, bubbleHeading } from "./bubble-card";
import { NoteView } from "./note-view";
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
  /* Messaggi di ogni area quando si è aperta la prima finestra: la risposta nuova
     si legge sopra la barra, anche se nel frattempo si cambia area. */
  const [baseCounts, setBaseCounts] = useState<Partial<Record<Area, number>>>({});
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

  /* Bolle aperte almeno una volta: una finestra resta leggibile anche se la
     sua bolla sparisce dalla cronologia (es. demo azzerata). */
  const seen = useRef(new Map<string, Bubble>());
  const bubbleOf = useCallback(
    (id: string) => allBubbles.find((b) => b.id === id) ?? seen.current.get(id),
    [allBubbles],
  );

  /* Le finestre delle bolle usano lo stesso sistema delle finestre della mappa. */
  const layerRef = useRef<HTMLDivElement>(null);
  const bounds = useElementSize(layerRef);
  const accepts = useCallback((id: string) => allBubbles.some((b) => b.id === id), [allBubbles]);
  const { wins, topId, layouts, api } = useWindowManager(bounds, { layoutsKey: "jarvis.chat-window-layouts.v1", accepts });

  const openBubble = useCallback(
    (bubble: Bubble) => {
      if (wins.length === 0) setBaseCounts(snapshotCounts(messagesByArea));
      seen.current.set(bubble.id, bubble);
      api.open(bubble.id);
    },
    [api, messagesByArea, wins.length],
  );
  /* «Apri tutte»: le bolle di una stessa risposta si aprono affiancate. */
  const openMany = useCallback(
    (bubbles: Bubble[]) => {
      bubbles.forEach(openBubble);
      if (bubbles.length > 1) api.tile();
    },
    [api, openBubble],
  );

  const getMeta = useCallback(
    (id: string): WindowMeta => {
      const b = bubbleOf(id);
      if (!b) return { title: "Elemento non più disponibile", icon: NotebookPen };
      return { title: bubbleHeading(b).title, group: AREA_LABEL[b.area], icon: b.kind === "booking" ? Armchair : NotebookPen };
    },
    [bubbleOf],
  );
  const renderBody = useCallback(
    (id: string) => {
      const b = bubbleOf(id);
      if (!b) return <p className="jv-label p-4">Questo elemento non è più nella cronologia.</p>;
      const onChanged = (patch: Partial<Bubble["preview"]>) => patchBubble(b.id, patch);
      return (
        <div className="mx-auto max-w-[1000px] px-4 py-4 md:px-6">
          {b.kind === "booking" ? <BookingView bubble={b} onChanged={onChanged} /> : <NoteView bubble={b} onChanged={onChanged} />}
        </div>
      );
    },
    [bubbleOf, patchBubble],
  );

  const sendMain = (text: string, files: LocalAttachment[]) => {
    void send(text, area, files);
  };

  /* Con delle finestre aperte la cronologia è coperta: l'ultima risposta si legge qui. */
  const reply = useMemo(() => {
    if (wins.length === 0) return null;
    const last = messages.slice(baseCounts[area] ?? 0).reverse().find((m) => m.role === "assistant");
    return last && last.role === "assistant" ? last : null;
  }, [messages, wins.length, baseCounts, area]);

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
              <div ref={layerRef} className="relative min-h-0 flex-1">
                <div className="h-full overflow-y-auto" aria-live="polite" aria-relevant="additions">
                  <Thread messages={messages} pending={pending} hydrated={hydrated} onOpenBubble={openBubble} onOpenAll={openMany} />
                </div>
                <WindowLayer
                  wins={wins}
                  topId={topId}
                  bounds={bounds}
                  layouts={layouts}
                  api={api}
                  getMeta={getMeta}
                  renderBody={renderBody}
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
