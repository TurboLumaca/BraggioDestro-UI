"use client";

import { useCallback, useEffect, useState } from "react";
import { seedHistory } from "@/lib/jarvis/chat/seed-history";
import type {
  Area,
  AssistantMessage,
  Bubble,
  ChatMessage,
  ChatResponse,
  LocalAttachment,
  UserMessage,
} from "@/lib/jarvis/chat/types";

const STORAGE_KEY = "jarvis-chat-v1";
const MAX_STORED = 200;

let uid = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}-${++uid}`;

function load(): ChatMessage[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : null;
  } catch {
    return null;
  }
}

function save(messages: ChatMessage[]) {
  try {
    /* Gli URL locali delle anteprime non sopravvivono al ricaricamento. */
    const slim = messages.slice(-MAX_STORED).map((m) =>
      m.role === "user"
        ? { ...m, attachments: m.attachments.map((a) => ({ name: a.name, size: a.size, type: a.type })) }
        : m,
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    /* Archivio pieno o bloccato: la chat funziona comunque, senza memoria. */
  }
}

/*
  Stato della chat unica: tutta la cronologia in un solo filo, ogni messaggio
  porta con sé l'area scelta nella barra laterale. Le richieste passano da
  POST /api/chat; la cronologia resta nel browser (localStorage).
*/
export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setMessages(load() ?? seedHistory());
      setHydrated(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (hydrated) save(messages);
  }, [messages, hydrated]);

  const send = useCallback(async (text: string, area: Area, attachments: LocalAttachment[]) => {
    const user: UserMessage = {
      id: newId("u"),
      role: "user",
      text,
      area,
      attachments,
      at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, user]);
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
          attachments: attachments.map((a) => ({ name: a.name, size: a.size, type: a.type })),
        }),
      });
      if (!res.ok) {
        reply = fail("Il gestionale non ha risposto come previsto. Riprova tra un attimo.");
      } else {
        const data = (await res.json()) as ChatResponse;
        reply = {
          id: newId("a"),
          role: "assistant",
          area,
          text: data.reply,
          steps: data.steps,
          bubbles: data.bubbles,
          at: new Date().toISOString(),
        };
      }
    } catch {
      reply = fail("Non riesco a raggiungere il server. Controlla la connessione e riprova.");
    }
    setMessages((prev) => [...prev, reply]);
    setPending(false);
    return reply;
  }, []);

  /** Aggiorna l'anteprima di una bolla dopo un'azione fatta nella vista. */
  const patchBubble = useCallback((bubbleId: string, patch: Partial<Bubble["preview"]>) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.role === "assistant" && m.bubbles.some((b) => b.id === bubbleId)
          ? {
              ...m,
              bubbles: m.bubbles.map((b) =>
                b.id === bubbleId ? ({ ...b, preview: { ...b.preview, ...patch } } as Bubble) : b,
              ),
            }
          : m,
      ),
    );
  }, []);

  /** Ripristina i dati demo del gestionale e la cronologia di partenza. */
  const resetDemo = useCallback(async () => {
    try {
      await fetch("/api/gestionale", { method: "DELETE" });
    } catch {
      /* Il ripristino lato server è opzionale: la cronologia riparte comunque. */
    }
    setMessages(seedHistory());
  }, []);

  return { messages, hydrated, pending, send, patchBubble, resetDemo };
}
