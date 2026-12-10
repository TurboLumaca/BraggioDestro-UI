import type { GestionaleOp } from "@/lib/jarvis/chat/types";

/*
  GATEWAY del gestionale: letture dei modelli di vista, azioni e ripristino
  dei dati demo. Come per la chat, il backend vero sostituisce solo questa
  implementazione.
*/
export type ViewResult<T> = { status: "ok"; data: T } | { status: "missing" } | { status: "error" };

export interface GestionaleGateway {
  fetchView<T>(url: string, signal?: AbortSignal): Promise<ViewResult<T>>;
  applyOp(op: GestionaleOp): Promise<{ ok: boolean; error?: string }>;
  resetDemo(): Promise<void>;
}

export class HttpGestionaleGateway implements GestionaleGateway {
  constructor(private readonly endpoint = "/api/gestionale") {}

  async fetchView<T>(url: string, signal?: AbortSignal): Promise<ViewResult<T>> {
    const res = await fetch(url, { signal, cache: "no-store" });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "error" };
    return { status: "ok", data: (await res.json()) as T };
  }

  async applyOp(op: GestionaleOp): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(this.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op),
      });
      return (await res.json()) as { ok: boolean; error?: string };
    } catch {
      return { ok: false, error: "Il gestionale non risponde." };
    }
  }

  async resetDemo(): Promise<void> {
    try {
      await fetch(this.endpoint, { method: "DELETE" });
    } catch {
      /* Il ripristino lato server è opzionale: la cronologia riparte comunque. */
    }
  }
}

export const gestionaleGateway: GestionaleGateway = new HttpGestionaleGateway();
