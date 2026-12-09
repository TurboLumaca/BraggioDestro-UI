"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AREA_LABEL, type Bubble, type ChatMessage, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { BubbleCard, bubbleHeading } from "./bubble-card";
import { BookingView } from "./booking-view";
import { Composer } from "./composer";
import { NoteView } from "./note-view";
import { PendingRow } from "./thread";

export interface BubbleOverlayProps {
  bubble: Bubble;
  /** Rettangolo della bolla cliccata: da lì parte l'ingrandimento. */
  origin: DOMRect | null;
  /** Messaggi arrivati dopo l'apertura della vista. */
  recent: ChatMessage[];
  pending: boolean;
  onClose: () => void;
  onSend: (text: string, attachments: LocalAttachment[]) => void;
  onOpenOther: (bubble: Bubble) => void;
  onPatch: (bubbleId: string, patch: Partial<Bubble["preview"]>) => void;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/* Margine del pannello rispetto allo schermo: deve coincidere con le classi sotto. */
function panelInset(): number {
  return window.matchMedia("(min-width: 768px)").matches ? 24 : 12;
}

/*
  Vista quasi a schermo intero. Si apre dalla bolla cliccata (ritaglio che
  cresce fino al pannello), non si apre mai da sola. In basso resta la barra
  per scrivere a Jarvis: le risposte compaiono qui sopra, le nuove bolle si
  aprono con un click.
*/
export function BubbleOverlay({
  bubble,
  origin,
  recent,
  pending,
  onClose,
  onSend,
  onOpenOther,
  onPatch,
}: BubbleOverlayProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  /* Ritaglio di partenza = rettangolo della bolla, misurato dal pannello finale. */
  const [clipFrom] = useState(() => {
    if (!origin || typeof window === "undefined") return null;
    const i = panelInset();
    const t = Math.max(0, origin.top - i);
    const l = Math.max(0, origin.left - i);
    const r = Math.max(0, window.innerWidth - i - origin.right);
    const b = Math.max(0, window.innerHeight - i - origin.bottom);
    return `inset(${t}px ${r}px ${b}px ${l}px round 16px)`;
  });

  /* Focus nel pannello all'apertura, e di nuovo sull'elemento di prima alla chiusura. */
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => prev?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      /* Con la ricerca aperta Esc chiude quella, non la vista. */
      if (document.querySelector('[data-slot="dialog-content"]')) return;
      if (e.key === "Escape") {
        const t = e.target as HTMLElement | null;
        /* Con del testo scritto Esc toglie solo il focus, senza buttare la bozza. */
        if (t instanceof HTMLTextAreaElement && draftRef.current.trim()) {
          t.blur();
          return;
        }
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
          (el) => el.offsetParent !== null,
        );
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === panelRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const h = bubbleHeading(bubble);
  const lastAssistant = [...recent].reverse().find((m) => m.role === "assistant");

  return (
    <div className="fixed inset-0 z-50">
      <motion.div
        className="absolute inset-0 bg-[var(--jv-ink)]/35 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${h.kind}: ${h.title}`}
        tabIndex={-1}
        initial={clipFrom ? { clipPath: clipFrom, opacity: 0.4 } : { opacity: 0, y: 12 }}
        animate={{ clipPath: "inset(0px 0px 0px 0px round 24px)", opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-3 flex flex-col overflow-hidden rounded-3xl border border-[var(--jv-border)] bg-[var(--jv-bg)] shadow-[0_40px_90px_-30px_rgb(5_30_74/0.55)] outline-none md:inset-6"
      >
        <div className="jv-stripe" style={{ ["--u" as string]: "0.3px" }} aria-hidden />
        <header className="flex shrink-0 items-center gap-3 border-b border-[var(--jv-border)] bg-[var(--jv-surface)] px-4 py-3 md:px-8">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[17px] font-semibold tracking-tight text-[var(--jv-ink)]">
              {h.title}
            </h2>
            <p className="jv-num mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--jv-text-dim)]">
              {h.meta}
              <Badge variant="neutral">{AREA_LABEL[bubble.area]}</Badge>
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose} aria-label="Chiudi la vista">
            <X aria-hidden />
            <span className="hidden sm:inline">Chiudi</span>
            <kbd className="jv-num hidden rounded bg-[var(--jv-slate)] px-1 text-[10px] sm:inline">Esc</kbd>
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8">
          <motion.div
            key={bubble.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: clipFrom ? 0.15 : 0 }}
            className="mx-auto max-w-[1100px]"
          >
            {bubble.kind === "booking" ? (
              <BookingView
                bubble={bubble}
                onChanged={(patch) => onPatch(bubble.id, patch)}
              />
            ) : (
              <NoteView
                bubble={bubble}
                onChanged={(patch) => onPatch(bubble.id, patch)}
              />
            )}
          </motion.div>
        </div>

        <footer className="shrink-0 border-t border-[var(--jv-border)] bg-[var(--jv-surface)] px-4 py-3 md:px-8">
          <div className="mx-auto max-w-[760px] space-y-3">
            {pending && <PendingRow />}
            {!pending && lastAssistant && lastAssistant.role === "assistant" && (
              <motion.div
                key={lastAssistant.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-h-[30vh] space-y-2.5 overflow-y-auto"
              >
                <p className="whitespace-pre-line text-[13.5px] leading-[1.5] text-[var(--jv-ink)]">
                  {lastAssistant.text}
                </p>
                {lastAssistant.bubbles.length > 0 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {lastAssistant.bubbles.map((b, i) => (
                      <BubbleCard key={b.id} bubble={b} compact seed={i + 3} onOpen={(nb) => onOpenOther(nb)} />
                    ))}
                  </div>
                )}
              </motion.div>
            )}
            <Composer
              area={bubble.area}
              value={draft}
              onChange={setDraft}
              onSend={onSend}
              disabled={pending}
              placeholder="Scrivi a Jarvis, la risposta compare qui sopra"
            />
          </div>
        </footer>
      </motion.div>
    </div>
  );
}
