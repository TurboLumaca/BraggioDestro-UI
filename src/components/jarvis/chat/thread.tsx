"use client";

import { motion, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, File as FileIcon, Film, LayoutPanelLeft, X } from "lucide-react";
import { animate, stagger, svg } from "animejs";
import { Button } from "@/components/ui/button";
import { useTheme } from "./theme";
import { fmtDateHuman, isoDate, pad2 } from "@/lib/jarvis/chat/time";
import {
  AREA_LABEL,
  type AssistantMessage,
  type Bubble,
  type ChatMessage,
  type ToolStep,
  type UserMessage,
} from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { ChatMarkdown } from "@/lib/render-markdown";
import { bubbleHeading, bubbleIsDead } from "./bubble-card";
import { ChatActivityLog } from "./chat-activity-log";
import { fmtSize } from "./composer";

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const dayKey = (iso: string) => isoDate(0, new Date(iso));

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function Separator({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-1 flex items-center gap-3" role="separator">
      <span className="h-px flex-1 bg-[var(--jv-border)]" />
      <span className="jv-label shrink-0">{children}</span>
      <span className="h-px flex-1 bg-[var(--jv-border)]" />
    </div>
  );
}

/* Tema Soft: domande e risposte emergono dalla superficie, con una molla, verso chi legge. */
function useEmerge() {
  const { theme } = useTheme();
  const soft = theme === "neu" || theme === "vampire";
  return soft
    ? {
        initial: { opacity: 0, y: 22, scale: 0.9 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { type: "spring" as const, stiffness: 260, damping: 20 },
      }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.22 },
      };
}

function UserRow({ m }: { m: UserMessage }) {
  const emerge = useEmerge();
  return (
    <motion.div
      {...emerge}
      className="flex flex-col items-end gap-1.5"
    >
      {m.attachments.length > 0 && (
        <ul className="flex max-w-[85%] flex-wrap justify-end gap-2" aria-label="Allegati inviati">
          {m.attachments.map((a, i) => (
            <li
              key={`${a.name}-${i}`}
              className="flex max-w-[230px] items-center gap-2 rounded-lg bg-[var(--jv-inset)] p-1 pr-2.5"
            >
              {a.previewUrl ? (
                <img src={a.previewUrl} alt="" className="h-9 w-9 shrink-0 rounded object-cover" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]">
                  <FileIcon className="h-4 w-4" aria-hidden />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-medium text-[var(--jv-ink)]">{a.name}</span>
                <span className="jv-num block text-[10.5px] text-[var(--jv-text-faint)]">{fmtSize(a.size)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="neu-msg neu-msg-user max-w-[88%] whitespace-pre-wrap border-r border-[var(--jv-border-strong)] py-0.5 pr-3.5 text-right text-[15px] leading-7 font-medium sm:text-[16px] text-[var(--jv-ink)]">
        {m.text}
      </p>
      <span className="jv-num text-[10.5px] text-[var(--jv-text-faint)]">{hhmm(m.at)}</span>
    </motion.div>
  );
}

function StepRow({ s }: { s: ToolStep }) {
  const Icon = s.status === "ok" ? Check : s.status === "avviso" ? AlertTriangle : X;
  return (
    <li className="flex items-start gap-2 text-[13.5px]">
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
          s.status === "ok"
            ? "bg-[var(--luce-ok,var(--jv-signal))] text-[var(--jv-on-accent)]"
            : "bg-[var(--jv-amber-light)] text-[var(--jv-amber-ink)]",
        )}
      >
        <Icon className="h-2.5 w-2.5" strokeWidth={3} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="font-semibold text-[var(--jv-ink)]">{s.label}</span>
        <span className="jv-num text-[var(--jv-text-dim)]">, {s.detail}</span>
      </span>
    </li>
  );
}

function AssistantRow({
  m,
  activeBubbleId,
  onOpenBubble,
  onOpenAll,
}: {
  m: AssistantMessage;
  activeBubbleId?: string | null;
  onOpenBubble: (b: Bubble, origin?: DOMRect | null) => void;
  onOpenAll: (bubbles: Bubble[]) => void;
}) {
  const emerge = useEmerge();
  return (
    <motion.div
      {...emerge}
      className="flex gap-3.5"
    >
      <JarvisMark />
      <div className="min-w-0 flex-1 space-y-4">
        {m.steps.length > 0 && (
          <ul className="space-y-2 rounded-xl bg-[var(--jv-inset)] px-4 py-3" aria-label="Azioni eseguite">
            {m.steps.map((s, i) => (
              <StepRow key={i} s={s} />
            ))}
          </ul>
        )}
        <ChatMarkdown
          text={m.text}
          className="neu-msg space-y-2.5 text-[15px] leading-7 sm:text-[16px] text-[var(--jv-graphite)]"
        />
        {m.videoLinks && m.videoLinks.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {m.videoLinks.map((vl, vi) => (
              <Link
                key={`${vl.videoId}-${vl.startSec}-${vi}`}
                href={`/mappa?open=archivio-video&video=${encodeURIComponent(vl.videoId)}&t=${vl.startSec}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--jv-border)] bg-[var(--jv-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--jv-ink)] transition-colors hover:border-[var(--jv-cobalt)] hover:text-[var(--jv-cobalt)]"
              >
                <Film className="h-3.5 w-3.5 text-[var(--jv-cobalt)]" aria-hidden />
                <span className="max-w-[260px] truncate">{vl.title}</span>
                <span className="jv-num rounded bg-[var(--jv-inset)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--jv-cobalt)]">
                  {vl.timecode}
                </span>
              </Link>
            ))}
          </div>
        )}
        {m.activityLog && <ChatActivityLog />}
        {m.bubbles.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-1">
            {m.bubbles.map((b) => {
              const h = bubbleHeading(b);
              const isActive = activeBubbleId === b.id;
              const dead = bubbleIsDead(b);
              return (
                <button
                  key={b.id}
                  type="button"
                  data-orb-id={b.id}
                  onClick={(e) => onOpenBubble(b, e.currentTarget.getBoundingClientRect())}
                  className={cn(
                    "neu-raised group flex w-full items-center justify-between gap-3 rounded-xl border-l-[3px] px-3.5 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                    isActive
                      ? "border-l-[var(--jv-cobalt)] bg-[var(--jv-ice-soft)]"
                      : dead
                        ? "border-l-[var(--jv-steel)] opacity-75"
                        : "border-l-[var(--jv-cobalt)]/55 bg-[var(--jv-surface)] hover:border-l-[var(--jv-cobalt)]",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[var(--jv-ink)]">
                      {h.title}
                    </span>
                    <span className="jv-num mt-0.5 block truncate text-[11.5px] text-[var(--jv-text-faint)]">
                      {h.kind} · {h.meta}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[var(--jv-cobalt)]">
                    {isActive ? "In vista" : "Apri scheda"}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </button>
              );
            })}
            {m.bubbles.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => onOpenAll(m.bubbles)}
              >
                <LayoutPanelLeft aria-hidden />
                Apri tutte ({m.bubbles.length})
              </Button>
            )}
          </div>
        )}
        <span className="jv-num block text-[10.5px] text-[var(--jv-text-faint)]">{hhmm(m.at)}</span>
      </div>
    </motion.div>
  );
}

/* Marchio del tema Soft: una U con il sorriso sotto, tracciata da Anime.js. */
function SoftMark({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || reduce) return;
    const anim = animate(svg.createDrawable(root.querySelectorAll("path")), {
      draw: ["0 0", "0 1"],
      ease: "inOutQuad",
      duration: 900,
      delay: stagger(260, { start: 150 }),
    });
    return () => {
      anim.revert();
    };
  }, [reduce]);
  return (
    <svg ref={ref} viewBox="0 0 32 32" aria-hidden className={cn("neu-raised mt-0.5 h-7 w-7 shrink-0 rounded-full p-1.5", className)}>
      <path d="M9 6 V15 a7 7 0 0 0 14 0 V6" fill="none" stroke="var(--jv-text-dim)" strokeWidth="3" strokeLinecap="round" />
      <path d="M10 26.5 q6 3 12 0" fill="none" stroke="var(--jv-signal)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function JarvisMark({ className }: { className?: string }) {
  const { theme } = useTheme();
  if (theme === "neu" || theme === "vampire") return <SoftMark className={className} />;
  /* Tre anelli concentrici, come l'ellisse della mappa. */
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("mt-0.5 h-7 w-7 shrink-0 rounded-full border border-[var(--jv-border)] bg-[var(--jv-surface)] p-1", className)}
    >
      <circle cx="16" cy="16" r="13" fill="none" stroke="var(--luce-metal, var(--jv-midnight))" strokeWidth="2" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="var(--jv-cobalt-bright)" strokeWidth="2" />
      <circle cx="16" cy="16" r="3.5" fill="var(--jv-signal)" />
    </svg>
  );
}

export function PendingRow() {
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <JarvisMark className="mt-0" />
      <div className="flex items-center gap-2 text-[13px] text-[var(--jv-text-dim)]">
        {/* Lancetta che gira su un anello: l'attesa si legge come un quadrante. */}
        <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" aria-hidden>
          <circle cx="10" cy="10" r="8" fill="none" stroke="var(--jv-border-strong)" strokeWidth="1.5" />
          <motion.path
            d="M10 2 A8 8 0 0 1 18 10"
            fill="none"
            stroke="var(--jv-signal)"
            strokeWidth="1.8"
            strokeLinecap="round"
            style={{ originX: "10px", originY: "10px" }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
          />
        </svg>
        Controllo il gestionale
      </div>
    </div>
  );
}

export interface ThreadProps {
  messages: ChatMessage[];
  pending: boolean;
  hydrated: boolean;
  activeBubbleId?: string | null;
  onOpenBubble: (b: Bubble, origin?: DOMRect | null) => void;
  onOpenAll: (bubbles: Bubble[]) => void;
}

/*
  Filo unico: tutte le conversazioni una dopo l'altra, con separatori di
  giorno e di area quando Luca cambia argomento dalla barra laterale.
*/
export function Thread({ messages, pending, hydrated, activeBubbleId, onOpenBubble, onOpenAll }: ThreadProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (!hydrated) return;
    endRef.current?.scrollIntoView({ behavior: first.current ? "auto" : "smooth", block: "end" });
    first.current = false;
  }, [messages.length, pending, hydrated]);

  /* Dove cambiano il giorno e l'area, calcolato prima del rendering. */
  const marks = useMemo(() => {
    const out: { day: string; showDay: boolean; showArea: boolean }[] = [];
    let lastDay = "";
    let lastArea: string | null = null;
    for (const m of messages) {
      const day = dayKey(m.at);
      const showArea = m.role === "user" && m.area !== lastArea;
      out.push({ day, showDay: day !== lastDay, showArea });
      lastDay = day;
      if (m.role === "user") lastArea = m.area;
    }
    return out;
  }, [messages]);

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-7 px-4 py-8 md:px-8">
      {messages.map((m, i) => {
        const { day, showDay, showArea } = marks[i];
        return (
          <Fragment key={m.id}>
            {showDay && <Separator>{capitalize(fmtDateHuman(day))}</Separator>}
            {showArea && (
              <p className="jv-label -mb-2">
                Area: <span className="font-semibold text-[var(--jv-cobalt)]">{AREA_LABEL[m.area]}</span>
              </p>
            )}
            {m.role === "user" ? (
              <UserRow m={m} />
            ) : (
              <AssistantRow m={m} activeBubbleId={activeBubbleId} onOpenBubble={onOpenBubble} onOpenAll={onOpenAll} />
            )}
          </Fragment>
        );
      })}
      {hydrated && messages.length === 0 && !pending && (
        <div className="neu-inset mx-auto my-12 flex max-w-md flex-col items-center gap-2 rounded-2xl bg-[var(--jv-inset)] px-6 py-8 text-center">
          <JarvisMark className="mt-0 size-9" />
          <p className="font-display text-[15px] font-semibold text-[var(--jv-ink)]">Nessun messaggio in quest&apos;area</p>
          <p className="text-[12.5px] leading-relaxed text-[var(--jv-text-faint)]">
            Scrivi una richiesta qui sotto o scegli uno dei suggerimenti rapidi per iniziare.
          </p>
        </div>
      )}
      {pending && <PendingRow />}
      <div ref={endRef} />
    </div>
  );
}
