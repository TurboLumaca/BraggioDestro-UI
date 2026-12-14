import { AREAS, type Area, type LocalAttachment } from "@/lib/jarvis/chat/types";

/*
  Passaggio di consegne tra la mappa e la chat: la barra in basso della mappa
  non conosce lo stato della conversazione, quindi lascia la domanda in
  sessionStorage e la chat la prende all'apertura. È un controller perché
  decide cosa succede a un'azione dell'utente senza toccare la grafica.

  Gli allegati non si possono scrivere in sessionStorage (le anteprime sono
  URL locali del documento): restano in memoria, e il passaggio alla chat
  avviene senza ricaricare la pagina, quindi arrivano intatti.
*/
const KEY = "jarvis-pending-prompt";

export interface PendingPrompt {
  text: string;
  area: Area;
  files: LocalAttachment[];
}

let pendingFiles: LocalAttachment[] = [];

export function stashPendingPrompt(prompt: PendingPrompt): void {
  pendingFiles = prompt.files;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ text: prompt.text, area: prompt.area }));
  } catch {
    /* Archivio non disponibile: la chat si apre senza la domanda. */
  }
}

const isArea = (a: unknown): a is Area => AREAS.some((x) => x.id === a);

/** Legge e cancella la domanda in attesa, una sola volta. */
export function takePendingPrompt(): PendingPrompt | null {
  const files = pendingFiles;
  pendingFiles = [];
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY);
    const p = JSON.parse(raw) as { text?: unknown; area?: unknown };
    if (typeof p.text !== "string" || !p.text.trim() || !isArea(p.area)) return null;
    return { text: p.text, area: p.area, files };
  } catch {
    return null;
  }
}
