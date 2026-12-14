import type { BackendVideoSearchHit } from "./gateways/video-gateway";
import type { ArchiveVideo } from "./video-archive-data";

export type VideoSearchSort = "relevance" | "date";

export interface VideoSearchHitItem {
  startSec: number;
  endSec: number;
  timecode: string;
  text: string;
  snippet: string;
}

export interface VideoSearchGroup {
  video: ArchiveVideo;
  hitCount: number;
  hits: VideoSearchHitItem[];
  titleMatched: boolean;
}

const DEDUP_WINDOW_SEC = 5;

function parseItDate(raw: string | null | undefined): number {
  if (!raw) return 0;
  const parts = raw.trim().split("/");
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts.map((p) => Number(p));
    if (dd && mm && yyyy) return new Date(yyyy, mm - 1, dd).getTime();
  }
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Centra una porzione leggibile di `text` intorno alla prima occorrenza di `query`
 * (o al primo token significativo), evitando di troncare fuori la parola cercata.
 */
export function centerSnippetAroundMatch(
  text: string,
  query: string,
  maxChars = 150,
): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxChars) return clean;

  const q = (query || "").trim().toLowerCase();
  const lower = clean.toLowerCase();

  let matchIndex = q ? lower.indexOf(q) : -1;
  let matchLen = q.length;

  if (matchIndex < 0 && q) {
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    for (const tok of tokens) {
      const idx = lower.indexOf(tok);
      if (idx >= 0) {
        matchIndex = idx;
        matchLen = tok.length;
        break;
      }
    }
  }

  if (matchIndex < 0) {
    const cut = clean.slice(0, maxChars);
    const lastSpace = cut.lastIndexOf(" ");
    return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
  }

  const half = Math.floor((maxChars - matchLen) / 2);
  let start = Math.max(0, matchIndex - half);
  let end = Math.min(clean.length, start + maxChars);
  if (end - start < maxChars) {
    start = Math.max(0, end - maxChars);
  }

  if (start > 0) {
    const nextSpace = clean.indexOf(" ", start);
    if (nextSpace > 0 && nextSpace < matchIndex) {
      start = nextSpace + 1;
    }
  }
  if (end < clean.length) {
    const prevSpace = clean.lastIndexOf(" ", end);
    if (prevSpace > matchIndex + matchLen) {
      end = prevSpace;
    }
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

/**
 * Raggruppa gli hit di trascrizione per video, deduplica i timestamp vicini (< 5s),
 * include i video che corrispondono nel titolo/fonte e ordina per rilevanza o data.
 */
export function groupHitsByVideo(
  hits: BackendVideoSearchHit[],
  videos: ArchiveVideo[],
  query: string,
  sortBy: VideoSearchSort = "relevance",
): VideoSearchGroup[] {
  const q = (query || "").trim().toLowerCase();
  const byVideoId = new Map<string, BackendVideoSearchHit[]>();
  for (const hit of hits) {
    const list = byVideoId.get(hit.video_id) ?? [];
    list.push(hit);
    byVideoId.set(hit.video_id, list);
  }

  const groups: VideoSearchGroup[] = [];

  for (const video of videos) {
    const rawHits = byVideoId.get(video.id) ?? [];
    const haystack = `${video.title} ${video.source} ${video.social?.platform ?? ""}`.toLowerCase();
    const titleMatched = Boolean(q && haystack.includes(q));

    if (rawHits.length === 0 && !titleMatched) continue;

    const sortedHits = [...rawHits].sort((a, b) => a.start_sec - b.start_sec);
    const deduped: VideoSearchHitItem[] = [];
    for (const h of sortedHits) {
      const prev = deduped[deduped.length - 1];
      if (prev && Math.abs(h.start_sec - prev.startSec) < DEDUP_WINDOW_SEC) {
        continue;
      }
      deduped.push({
        startSec: Math.max(0, Math.round(h.start_sec)),
        endSec: Math.max(0, Math.round(h.end_sec)),
        timecode: h.timecode,
        text: h.text,
        snippet: centerSnippetAroundMatch(h.text, query),
      });
    }

    groups.push({
      video,
      hitCount: deduped.length,
      hits: deduped,
      titleMatched,
    });
  }

  groups.sort((a, b) => {
    const da = parseItDate(a.video.date);
    const db = parseItDate(b.video.date);
    if (sortBy === "date") {
      if (db !== da) return db - da;
      return b.hitCount - a.hitCount;
    }
    if (b.hitCount !== a.hitCount) return b.hitCount - a.hitCount;
    return db - da;
  });

  return groups;
}
