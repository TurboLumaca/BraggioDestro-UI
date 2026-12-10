"use client";

import { motion } from "motion/react";
import { Fragment, useEffect, useMemo, useRef } from "react";
import { AlertTriangle, Check, File as FileIcon, LayoutPanelLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { BubbleOrb } from "./bubble-card";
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

function UserRow({ m }: { m: UserMessage }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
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
      <p className="max-w-[85%] whitespace-pre-wrap border-r border-[var(--jv-border-strong)] py-0.5 pr-3.5 text-right text-[14.5px] leading-6 font-medium text-[var(--jv-ink)]">
        {m.text}
      </p>
      <span className="jv-num text-[10.5px] text-[var(--jv-text-faint)]">{hhmm(m.at)}</span>
    </motion.div>
  );
}

function StepRow({ s }: { s: ToolStep }) {
  const Icon = s.status === "ok" ? Check : s.status === "avviso" ? AlertTriangle : X;
  return (
    <li className="flex items-start gap-2 text-[12px]">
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
  onOpenBubble,
  onOpenAll,
}: {
  m: AssistantMessage;
  onOpenBubble: (b: Bubble, origin: DOMRect) => void;
  onOpenAll: (bubbles: Bubble[]) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="flex gap-3"
    >
      <JarvisMark />
      <div className="min-w-0 flex-1 space-y-3">
        {m.steps.length > 0 && (
          <ul className="space-y-1.5 rounded-xl bg-[var(--jv-inset)] px-3 py-2.5" aria-label="Azioni eseguite">
            {m.steps.map((s, i) => (
              <StepRow key={i} s={s} />
            ))}
          </ul>
        )}
        <p className="whitespace-pre-line text-[14.5px] leading-6 text-[var(--jv-graphite)]">{m.text}</p>
        {m.activityLog && <ChatActivityLog />}
        {m.bubbles.length > 0 && (
          <div className="flex flex-wrap gap-5 pt-2 pb-1">
            {m.bubbles.map((b, i) => (
              <BubbleOrb key={b.id} bubble={b} seed={i + m.id.length} onOpen={onOpenBubble} />
            ))}
            {m.bubbles.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-center"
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

export function JarvisMark({ className }: { className?: string }) {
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
  onOpenBubble: (b: Bubble, origin: DOMRect) => void;
  onOpenAll: (bubbles: Bubble[]) => void;
}

/*
  Filo unico: tutte le conversazioni una dopo l'altra, con separatori di
  giorno e di area quando Luca cambia argomento dalla barra laterale.
*/
export function Thread({ messages, pending, hydrated, onOpenBubble, onOpenAll }: ThreadProps) {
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
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-6 md:px-6">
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
              <AssistantRow m={m} onOpenBubble={onOpenBubble} onOpenAll={onOpenAll} />
            )}
          </Fragment>
        );
      })}
      {pending && <PendingRow />}
      <div ref={endRef} />
    </div>
  );
}
