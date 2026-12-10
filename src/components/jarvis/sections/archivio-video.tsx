"use client";

import { VideoArchive } from "@/components/jarvis/video-archive";
import type { SectionProps } from "./ui";

/* Archivio video: lettore, trascrizione, commenti e stato della pipeline sul NAS. */
export function ArchivioVideo(_props: SectionProps) {
  return <VideoArchive />;
}
