"use client";

import { LayoutPanelLeft } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "@/components/jarvis/topbar";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";
import { AREAS, AREA_LABEL, type Area, type Bubble, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { AreaSidebar, AreaTabs } from "./area-sidebar";
import { BubbleOrb } from "./bubble-card";
import { ChatWindows, type WindowEntry } from "./chat-windows";
import { ChatPalette } from "./chat-palette";
import { Composer } from "./composer";
import { SUGGESTIONS } from "./suggestions";
import { Thread } from "./thread";
import { takePendingPrompt } from "@/lib/jarvis/controllers/pending-prompt";
import { THEME_CLASS, useTheme } from "./theme";
import { useChat } from "./use-chat";
import { cn } from "@/lib/utils";

/*
  Schermata dell'amministratore: quattro chat separate per area (Soldi,
  Collaboratori, Riunioni, Progetti). La barra laterale o il selettore nella
  barra scelgono l'area; le azioni eseguite compaiono come sfere apribili in
  finestre, mentre la barra per scrivere resta sempre disponibile.
*/
export function ChatApp() {
  const { messagesByArea, hydrated, pending, send, patchBubble, resetDemo } = useChat();
  const [area, setArea] = useState<Area>("soldi");
  const messages = useMemo(() => messagesByArea[area] ?? [], [messagesByArea, area]);
  const [draft, setDraft] = useState("");
  const [windows, setWindows] = useState<WindowEntry[]>([]);
  /* Messaggi presenti quando si è aperta la prima finestra: la risposta nuova si legge sopra la barra. */
  const [baseCount, setBaseCount] = useState(0);
  const slotRef = useRef(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme } = useTheme();

  /* Domanda lasciata dalla barra della mappa: parte appena la cronologia è pronta. */
  const pickedUp = useRef(false);
  useEffect(() => {
    if (!hydrated || pickedUp.current) return;
    pickedUp.current = true;
    const p = takePendingPrompt();
    if (!p) return;
    setArea(p.area);
    void send(p.text, p.area, []);
  }, [hydrated, send]);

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
    for (const a of AREAS) {
      for (const m of messagesByArea[a.id] ?? []) {
        if (m.role === "user") c[a.id] += 1;
      }
    }
    return c;
  }, [messagesByArea]);

  const allBubbles = useMemo(
    () =>
      AREAS.flatMap((a) =>
        (messagesByArea[a.id] ?? []).flatMap((m) =>
          m.role === "assistant" ? m.bubbles : [],
        ),
      ).reverse(),
    [messagesByArea],
  );

  const openBubble = useCallback(
    (bubble: Bubble, origin: DOMRect | null) => {
      if (windows.length === 0) setBaseCount(messages.length);
      setWindows((ws) => {
        const existing = ws.find((w) => w.bubble.id === bubble.id);
        /* Già aperta: la porto davanti invece di duplicarla. */
        if (existing) return [...ws.filter((w) => w !== existing), existing];
        return [...ws, { bubble, origin, slot: slotRef.current++ }];
      });
    },
    [messages.length, windows.length],
  );
  /* «Apri tutte»: le bolle di una stessa risposta si aprono una accanto all'altra. */
  const openMany = useCallback(
    (bubbles: Bubble[]) => {
      if (windows.length === 0) setBaseCount(messages.length);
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
    [messages.length, windows.length],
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
    const last = messages.slice(baseCount).reverse().find((m) => m.role === "assistant");
    return last && last.role === "assistant" ? last : null;
  }, [messages, windows.length, baseCount]);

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
            <TopBar
              onOpenPalette={() => setPaletteOpen(true)}
              placeholder="Cerca un'area, una prenotazione o una nota"
            />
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
                <div className="mx-auto max-w-[760px] space-y-2.5">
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
                  <ComposerLoader
                    active
                    colors={theme === "neu" ? ["#c9ccd6", "#ffffff", "#9c2a36", "#b9bdc9"] : ["#5eead4", "#46baec", "#e633a4", "#f59e0b"]}
                    arc={pending ? 260 : 200}
                    taper={0.5}
                    speed={pending ? 2.4 : 5.5}
                    intensity={pending ? 0.95 : 0.55}
                    bloom={pending ? 20 : 14}
                    bloomStrength={pending ? 0.42 : 0.25}
                  >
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
                  </ComposerLoader>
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

      </div>
    </MotionConfig>
  );
}
