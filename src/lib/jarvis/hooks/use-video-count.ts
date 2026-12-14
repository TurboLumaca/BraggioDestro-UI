"use client";

import { useEffect, useState } from "react";
import {
  getVideoArchiveCount,
  loadBackendArchiveVideos,
  subscribeVideoArchiveCount,
} from "@/lib/jarvis/controllers/video-controller";

/**
 * Restituisce il badge aggiornato per "archivio-video" (es. "98") sincronizzato
 * col backend senza creare hydration mismatch né chiamate API duplicate.
 */
export function useLiveNavBadge(id: string, fallbackBadge?: string): string | undefined {
  const [liveCount, setLiveCount] = useState<number | null>(null);

  useEffect(() => {
    if (id !== "archivio-video") return;
    setLiveCount(getVideoArchiveCount());
    const unsub = subscribeVideoArchiveCount(() => {
      setLiveCount(getVideoArchiveCount());
    });
    void loadBackendArchiveVideos();
    return unsub;
  }, [id]);

  if (id === "archivio-video" && liveCount !== null) {
    return String(liveCount);
  }
  return fallbackBadge;
}
