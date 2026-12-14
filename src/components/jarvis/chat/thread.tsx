"use client";

import { motion } from "motion/react";
import { Fragment, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { AlertTriangle, Armchair, ArrowRight, Check, File as FileIcon, Film, LayoutPanelLeft, NotebookPen, X } from "lucide-react";
import { BrandMark } from "../brand";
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
      <BrandMark className="neu-raised mt-0.5" />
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
                    "neu-raised group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-l-[3px] px-3.5 py-2.5 text-left outline-none transition hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                    isActive
                      ? "border-l-[var(--jv-cobalt)] bg-[var(--jv-ice-soft)]"
                      : dead
                        ? "border-l-[var(--jv-steel)] opacity-75"
                        : "border-l-[var(--jv-cobalt)]/55 bg-[var(--jv-surface)] hover:border-l-[var(--jv-cobalt)]",
                  )}
                >
                  <span className="neu-raised flex size-8 shrink-0 items-center justify-center rounded-lg text-[var(--jv-cobalt)]" aria-hidden>
                    {b.kind === "booking" ? <Armchair className="size-4" /> : <NotebookPen className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[var(--jv-ink)]">
                      {h.title}
                    </span>
                    <span className="jv-num mt-0.5 block truncate text-[11.5px] text-[var(--jv-text-faint)]">
                      {h.kind} · {h.meta}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors",
                      isActive
                        ? "neu-inset bg-[var(--jv-inset)] text-[var(--jv-cobalt)]"
                        : "bg-[var(--jv-signal)] text-[var(--jv-on-accent)] group-hover:brightness-125",
                    )}
                  >
                    {isActive ? "In vista" : "Apri"}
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

export function PendingRow() {
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <BrandMark className="neu-raised" />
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
          <BrandMark className="neu-raised size-9" />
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
