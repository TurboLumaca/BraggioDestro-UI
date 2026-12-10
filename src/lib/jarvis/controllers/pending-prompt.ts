import type { Area } from "@/lib/jarvis/chat/types";

/*
  Passaggio di consegne tra la mappa e la chat: la barra in basso della mappa
  non conosce lo stato della conversazione, quindi lascia la domanda in
  sessionStorage e la chat la prende all'apertura. È un controller perché
  decide cosa succede a un'azione dell'utente senza toccare la grafica.
*/
const KEY = "jarvis-pending-prompt";

export interface PendingPrompt {
  text: string;
  area: Area;
}

export function stashPendingPrompt(prompt: PendingPrompt): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(prompt));
  } catch {
    /* Archivio non disponibile: la chat si apre senza la domanda. */
  }
}

/** Legge e cancella la domanda in attesa, una sola volta. */
export function takePendingPrompt(): PendingPrompt | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY);
    const p = JSON.parse(raw) as Partial<PendingPrompt>;
    if (typeof p.text !== "string" || !p.text.trim() || typeof p.area !== "string") return null;
    return { text: p.text, area: p.area as Area };
  } catch {
    return null;
  }
}
