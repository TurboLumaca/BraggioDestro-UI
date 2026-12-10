"use client";

import { useCallback, useEffect, useState } from "react";
import { seedHistoriesByArea } from "@/lib/jarvis/chat/seed-history";
import {
  AREAS,
  type Area,
  type AssistantMessage,
  type Bubble,
  type ChatMessage,
  type ChatResponse,
  type LocalAttachment,
  type UserMessage,
} from "@/lib/jarvis/chat/types";

const STORAGE_KEY = "jarvis-chat-v2";
const MAX_STORED_PER_AREA = 100;

let uid = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}-${++uid}`;

const EMPTY_BY_AREA: Record<Area, ChatMessage[]> = {
  soldi: [],
  collaboratori: [],
  riunioni: [],
  progetti: [],
};

function load(): Record<Area, ChatMessage[]> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const result: Record<Area, ChatMessage[]> = {
      soldi: [],
      collaboratori: [],
      riunioni: [],
      progetti: [],
    };
    for (const a of AREAS) {
      if (Array.isArray(obj[a.id])) {
        result[a.id] = obj[a.id] as ChatMessage[];
      }
    }
    return result;
  } catch {
    return null;
  }
}

function save(byArea: Record<Area, ChatMessage[]>) {
  try {
    const slim = {} as Record<Area, ChatMessage[]>;
    for (const a of AREAS) {
      slim[a.id] = (byArea[a.id] ?? []).slice(-MAX_STORED_PER_AREA).map((m) =>
        m.role === "user"
          ? {
              ...m,
              attachments: m.attachments.map((att) => ({
                name: att.name,
                size: att.size,
                type: att.type,
              })),
            }
          : m,
      );
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    /* Archivio pieno o bloccato: la chat funziona comunque, senza memoria. */
  }
}

/*
  Stato delle 4 chat separate per area (Soldi, Collaboratori, Riunioni, Progetti).
  Ogni area mantiene la propria cronologia; le richieste passano da POST /api/chat
  e vengono salvate nel browser (localStorage).
*/
export function useChat() {
  const [messagesByArea, setMessagesByArea] =
    useState<Record<Area, ChatMessage[]>>(EMPTY_BY_AREA);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setMessagesByArea(load() ?? seedHistoriesByArea());
      setHydrated(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (hydrated) save(messagesByArea);
  }, [messagesByArea, hydrated]);

  const send = useCallback(
    async (text: string, area: Area, attachments: LocalAttachment[]) => {
      const user: UserMessage = {
        id: newId("u"),
        role: "user",
        text,
        area,
        attachments,
        at: new Date().toISOString(),
      };
      setMessagesByArea((prev) => ({
        ...prev,
        [area]: [...(prev[area] ?? []), user],
      }));
      setPending(true);

      const fail = (reason: string): AssistantMessage => ({
        id: newId("a"),
        role: "assistant",
        area,
        text: reason,
        steps: [],
        bubbles: [],
        at: new Date().toISOString(),
      });

      let reply: AssistantMessage;
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text,
            area,
            attachments: attachments.map((a) => ({
              name: a.name,
              size: a.size,
              type: a.type,
            })),
          }),
        });
        if (!res.ok) {
          reply = fail(
            "Il gestionale non ha risposto come previsto. Riprova tra un attimo.",
          );
        } else {
          const data = (await res.json()) as ChatResponse;
          reply = {
            id: newId("a"),
            role: "assistant",
            area,
            text: data.reply,
            steps: data.steps,
            bubbles: data.bubbles,
            activityLog: data.activityLog,
            at: new Date().toISOString(),
          };
        }
      } catch {
        reply = fail(
          "Non riesco a raggiungere il server. Controlla la connessione e riprova.",
        );
      }
      setMessagesByArea((prev) => ({
        ...prev,
        [area]: [...(prev[area] ?? []), reply],
      }));
      setPending(false);
      return reply;
    },
    [],
  );

  /** Aggiorna l'anteprima di una bolla dopo un'azione fatta nella vista. */
  const patchBubble = useCallback(
    (bubbleId: string, patch: Partial<Bubble["preview"]>) => {
      setMessagesByArea((prev) => {
        const next = { ...prev };
        for (const a of AREAS) {
          next[a.id] = prev[a.id].map((m) =>
            m.role === "assistant" && m.bubbles.some((b) => b.id === bubbleId)
              ? {
                  ...m,
                  bubbles: m.bubbles.map((b) =>
                    b.id === bubbleId
                      ? ({
                          ...b,
                          preview: { ...b.preview, ...patch },
                        } as Bubble)
                      : b,
                  ),
                }
              : m,
          );
        }
        return next;
      });
    },
    [],
  );

  /** Ripristina i dati demo del gestionale e le 4 cronologie di partenza. */
  const resetDemo = useCallback(async () => {
    try {
      await fetch("/api/gestionale", { method: "DELETE" });
    } catch {
      /* Il ripristino lato server è opzionale: la cronologia riparte comunque. */
    }
    setMessagesByArea(seedHistoriesByArea());
  }, []);

  return { messagesByArea, hydrated, pending, send, patchBubble, resetDemo };
}
