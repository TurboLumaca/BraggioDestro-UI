"use client";

import { useCallback, useEffect, useState } from "react";
import { gestionaleGateway, type ViewResult } from "@/lib/jarvis/gateways/gestionale-gateway";
import type { GestionaleOp } from "@/lib/jarvis/chat/types";

type Loaded<T> = ({ url: string } & ViewResult<T>);

/*
  Legge il modello di una vista dal gestionale. Quando l'indirizzo cambia lo
  stato torna a «loading» da solo (si confronta l'URL caricato), mentre
  reload() aggiorna in silenzio senza far lampeggiare la vista.
*/
export function useViewModel<T>(url: string) {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    gestionaleGateway
      .fetchView<T>(url, ac.signal)
      .then((r) => setLoaded({ url, ...r }))
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setLoaded({ url, status: "error" });
      });
    return () => ac.abort();
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const state: { status: "loading" } | Loaded<T> = loaded && loaded.url === url ? loaded : { status: "loading" };
  return { state, reload };
}

export const postOp = (op: GestionaleOp) => gestionaleGateway.applyOp(op);
