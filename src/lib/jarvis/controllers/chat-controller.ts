import { seedHistoriesByArea } from "@/lib/jarvis/chat/seed-history";
import type { Area, Bubble, LocalAttachment } from "@/lib/jarvis/chat/types";
import { ChatGatewayError, HttpChatGateway, type ChatGateway } from "@/lib/jarvis/gateways/chat-gateway";
import { LocalChatStorage, type ChatStorage } from "@/lib/jarvis/gateways/chat-storage";
import { gestionaleGateway, type GestionaleGateway } from "@/lib/jarvis/gateways/gestionale-gateway";
import {
  buildAssistantMessage,
  buildFailureMessage,
  buildUserMessage,
  initialChatState,
  withBubblePatch,
  withHistory,
  withMessage,
  withPending,
  type ChatState,
} from "@/lib/jarvis/models/chat-model";

/*
  CONTROLLER. Decide cosa succede quando l'utente fa qualcosa: manda una
  domanda, ripristina i dati, tocca una bolla. Usa il model per cambiare lo
  stato e i gateway per parlare col mondo esterno; non sa nulla di React né
  di grafica. Le viste lo leggono con subscribe/getSnapshot
  (useSyncExternalStore) e gli passano le azioni dell'utente.
*/
const SAVE_DELAY_MS = 300;

export class ChatController {
  private state: ChatState = initialChatState;
  private readonly listeners = new Set<() => void>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly chatGateway: ChatGateway,
    private readonly storage: ChatStorage,
    private readonly gestionale: GestionaleGateway,
  ) {}

  /* ── Lettura (per le viste) ─────────────────────────────────────────── */

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ChatState => this.state;

  getServerSnapshot = (): ChatState => initialChatState;

  /* ── Azioni ─────────────────────────────────────────────────────────── */

  /** Legge la cronologia salvata, o quella di partenza al primo avvio. */
  hydrate(): void {
    if (this.state.hydrated) return;
    this.commit(withHistory(this.state, this.storage.load() ?? seedHistoriesByArea()), false);
  }

  async send(text: string, area: Area, attachments: LocalAttachment[]) {
    this.commit(withPending(withMessage(this.state, buildUserMessage(text, area, attachments)), area, true));
    let reply;
    try {
      const response = await this.chatGateway.send({
        text,
        area,
        attachments: attachments.map(({ name, size, type }) => ({ name, size, type })),
      });
      reply = buildAssistantMessage(area, response);
    } catch (e) {
      reply = buildFailureMessage(
        area,
        e instanceof ChatGatewayError ? e.message : "Qualcosa non ha funzionato. Riprova tra un attimo.",
      );
    }
    this.commit(withPending(withMessage(this.state, reply), area, false));
    return reply;
  }

  patchBubble(bubbleId: string, patch: Partial<Bubble["preview"]>): void {
    this.commit(withBubblePatch(this.state, bubbleId, patch));
  }

  /** Ripristina i dati demo del gestionale e le quattro cronologie di partenza. */
  async resetDemo(): Promise<void> {
    await this.gestionale.resetDemo();
    this.commit(withHistory(this.state, seedHistoriesByArea()));
  }

  /* ── Interno ────────────────────────────────────────────────────────── */

  private commit(next: ChatState, persist = true): void {
    if (next === this.state) return;
    const chatsChanged = next.chats !== this.state.chats;
    this.state = next;
    this.listeners.forEach((l) => l());
    if (persist && chatsChanged && next.hydrated) this.scheduleSave();
  }

  /* Salvataggio ritardato: durante una risposta lo stato cambia più volte e
     serializzare ogni volta tutta la cronologia sarebbe lavoro sprecato. */
  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.storage.save(this.state.chats);
    }, SAVE_DELAY_MS);
  }
}

let instance: ChatController | null = null;

/** Un solo controller per scheda del browser, creato al primo uso. */
export function getChatController(): ChatController {
  instance ??= new ChatController(new HttpChatGateway(), new LocalChatStorage(), gestionaleGateway);
  return instance;
}
