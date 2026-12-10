import { AREAS, type ChatMessage } from "@/lib/jarvis/chat/types";
import { emptyChats, type ChatsByArea } from "@/lib/jarvis/models/chat-model";

/*
  GATEWAY dell'archivio. Oggi la cronologia vive nel browser; con il backend
  vero questa interfaccia passa a un servizio e la cronologia segue l'utente.
*/
export interface ChatStorage {
  load(): ChatsByArea | null;
  save(chats: ChatsByArea): void;
}

const KEY = "jarvis-chat-v2";
const MAX_PER_AREA = 100;

const isMessage = (m: unknown): m is ChatMessage =>
  !!m &&
  typeof m === "object" &&
  typeof (m as ChatMessage).id === "string" &&
  ((m as ChatMessage).role === "user" || (m as ChatMessage).role === "assistant");

export class LocalChatStorage implements ChatStorage {
  load(): ChatsByArea | null {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      const obj = parsed as Record<string, unknown>;
      const chats = emptyChats();
      for (const { id } of AREAS) {
        const list = obj[id];
        /* Si scartano i messaggi malformati invece di fidarsi di ciò che c'è nell'archivio. */
        if (Array.isArray(list)) chats[id] = list.filter(isMessage);
      }
      return chats;
    } catch {
      return null;
    }
  }

  save(chats: ChatsByArea): void {
    try {
      const slim = emptyChats();
      for (const { id } of AREAS) {
        slim[id] = chats[id].slice(-MAX_PER_AREA).map((m) =>
          m.role === "user"
            ? { ...m, attachments: m.attachments.map(({ name, size, type }) => ({ name, size, type })) }
            : m,
        );
      }
      window.localStorage.setItem(KEY, JSON.stringify(slim));
    } catch {
      /* Archivio pieno o bloccato: la chat funziona comunque, senza memoria. */
    }
  }
}
