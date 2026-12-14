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

/*
  MODEL. Lo stato delle quattro chat e le uniche operazioni che lo cambiano.
  Niente React, niente rete, niente archivio: sono funzioni pure, quindi si
  provano da sole e restano uguali quando arriverà il backend vero.
*/

export type ChatsByArea = Record<Area, ChatMessage[]>;

export interface ChatState {
  chats: ChatsByArea;
  /** La cronologia è stata letta dall'archivio (prima è vuota). */
  hydrated: boolean;
  /** Aree con una richiesta in viaggio: l'attesa si vede solo nella chat che l'ha mandata. */
  pending: Record<Area, boolean>;
}

export const emptyChats = (): ChatsByArea => ({ soldi: [], collaboratori: [], riunioni: [], progetti: [] });

const noPending = (): Record<Area, boolean> => ({ soldi: false, collaboratori: false, riunioni: false, progetti: false });

export const initialChatState: ChatState = { chats: emptyChats(), hydrated: false, pending: noPending() };

let uid = 0;
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++uid}`;

export function buildUserMessage(text: string, area: Area, attachments: LocalAttachment[]): UserMessage {
  return { id: newId("u"), role: "user", text, area, attachments, at: new Date().toISOString() };
}

export function buildAssistantMessage(area: Area, response: ChatResponse): AssistantMessage {
  return {
    id: newId("a"),
    role: "assistant",
    area,
    text: response.reply,
    steps: response.steps,
    bubbles: response.bubbles,
    videoLinks: response.videoLinks,
    activityLog: response.activityLog,
    at: new Date().toISOString(),
  };
}

/** Risposta di servizio quando il gestionale non risponde: spiega cosa fare. */
export function buildFailureMessage(area: Area, reason: string): AssistantMessage {
  return buildAssistantMessage(area, { reply: reason, steps: [], bubbles: [] });
}

/* ── Transizioni di stato ─────────────────────────────────────────────── */

export function withHistory(state: ChatState, chats: ChatsByArea): ChatState {
  return { ...state, chats, hydrated: true };
}

export function withMessage(state: ChatState, message: ChatMessage): ChatState {
  const list = state.chats[message.area] ?? [];
  return { ...state, chats: { ...state.chats, [message.area]: [...list, message] } };
}

export function withPending(state: ChatState, area: Area, pending: boolean): ChatState {
  return state.pending[area] === pending ? state : { ...state, pending: { ...state.pending, [area]: pending } };
}

/** Aggiorna l'anteprima di una bolla dopo un'azione fatta nella sua vista. */
export function withBubblePatch(state: ChatState, bubbleId: string, patch: Partial<Bubble["preview"]>): ChatState {
  let changed = false;
  const chats = { ...state.chats };
  for (const { id } of AREAS) {
    const list = state.chats[id];
    if (!list.some((m) => m.role === "assistant" && m.bubbles.some((b) => b.id === bubbleId))) continue;
    changed = true;
    chats[id] = list.map((m) =>
      m.role === "assistant" && m.bubbles.some((b) => b.id === bubbleId)
        ? {
            ...m,
            bubbles: m.bubbles.map((b) =>
              b.id === bubbleId ? ({ ...b, preview: { ...b.preview, ...patch } } as Bubble) : b,
            ),
          }
        : m,
    );
  }
  return changed ? { ...state, chats } : state;
}

/* ── Selettori ────────────────────────────────────────────────────────── */

/** Richieste fatte dall'utente in ogni area. */
export function countUserMessages(chats: ChatsByArea): Record<Area, number> {
  const out = emptyCounts();
  for (const { id } of AREAS) out[id] = chats[id].filter((m) => m.role === "user").length;
  return out;
}
const emptyCounts = (): Record<Area, number> => ({ soldi: 0, collaboratori: 0, riunioni: 0, progetti: 0 });

/** Tutte le bolle, dalla più recente. */
export function collectBubbles(chats: ChatsByArea): Bubble[] {
  return AREAS.flatMap(({ id }) => chats[id].flatMap((m) => (m.role === "assistant" ? m.bubbles : []))).reverse();
}
