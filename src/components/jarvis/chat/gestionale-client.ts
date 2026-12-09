"use client";

import { useCallback, useEffect, useState } from "react";
import type { GestionaleOp } from "@/lib/jarvis/chat/types";

type Loaded<T> =
  | { url: string; status: "ok"; data: T }
  | { url: string; status: "missing" }
  | { url: string; status: "error" };

/*
  Legge il modello di una vista da GET /api/gestionale. Quando l'indirizzo
  cambia lo stato torna a «loading» da solo (si confronta l'URL caricato),
  mentre reload() aggiorna in silenzio senza far lampeggiare la vista.
*/
export function useViewModel<T>(url: string) {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    fetch(url, { signal: ac.signal, cache: "no-store" })
      .then(async (res) => {
        if (res.status === 404) setLoaded({ url, status: "missing" });
        else if (!res.ok) setLoaded({ url, status: "error" });
        else setLoaded({ url, status: "ok", data: (await res.json()) as T });
      })
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setLoaded({ url, status: "error" });
      });
    return () => ac.abort();
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const state: { status: "loading" } | Loaded<T> =
    loaded && loaded.url === url ? loaded : { status: "loading" };
  return { state, reload };
}

export async function postOp(op: GestionaleOp): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/gestionale", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(op),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: "Il gestionale non risponde." };
  }
}
