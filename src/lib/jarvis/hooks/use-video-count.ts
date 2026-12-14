"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getVideoArchiveCount,
  loadBackendArchiveVideos,
  subscribeVideoArchiveCount,
} from "@/lib/jarvis/controllers/video-controller";

const noSubscribe = () => () => {};

/**
 * Restituisce il badge aggiornato per "archivio-video" (es. "98") sincronizzato
 * col backend senza creare hydration mismatch né chiamate API duplicate.
 */
export function useLiveNavBadge(id: string, fallbackBadge?: string): string | undefined {
  const isArchive = id === "archivio-video";
  const liveCount = useSyncExternalStore(
    isArchive ? subscribeVideoArchiveCount : noSubscribe,
    getVideoArchiveCount,
    () => null,
  );

  useEffect(() => {
    if (isArchive) void loadBackendArchiveVideos();
  }, [isArchive]);

  if (isArchive && liveCount !== null) return String(liveCount);
  return fallbackBadge;
}
