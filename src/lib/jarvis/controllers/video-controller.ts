import type { EntityId, TagId } from "@/lib/jarvis/data";
import { TAG_OF_ENTITY } from "@/lib/jarvis/data";
import {
  ARCHIVE_VIDEOS,
  TEAM,
  type ArchiveVideo,
  type Chapter,
  type TranscriptSegment,
} from "@/lib/jarvis/video-archive-data";
import {
  videoGateway,
  type BackendVideoDetail,
  type BackendVideoItem,
  type BackendVideoSearchHit,
  type VideoAskResponse,
  type ZoomIngestPayload,
} from "@/lib/jarvis/gateways/video-gateway";

/*
  CONTROLLER VIDEO · Adatta i record reali di jarvis-alpha (FastAPI) al formato
  ArchiveVideo usato dalla UI di Nikita, mantenendo un fallback pulito ai dati
  locali quando il backend non è raggiungibile.
*/

export interface VideoArchiveState {
  videos: ArchiveVideo[];
  backendOnline: boolean;
  loading: boolean;
  workerPaused: boolean;
  error: string | null;
}

const VALID_ENTITIES = new Set<string>(["LBC_HOLDING", "GENIO_SRL", "PIVA_TITOLARE", "PRIVATO"]);

function toDateIt(iso: string | null | undefined): string {
  if (!iso) return "05/12/2026";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "05/12/2026";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function toStage(status: string): { stage: ArchiveVideo["stage"]; progress: number } {
  const s = (status || "").toLowerCase();
  if (s.includes("complet")) return { stage: "pronto", progress: 100 };
  if (s.includes("trascr")) return { stage: "trascrizione", progress: 55 };
  if (s.includes("catalog") || s.includes("elabor")) return { stage: "catalogazione", progress: 75 };
  return { stage: "coda", progress: 0 };
}

function toTag(entityCode: string): TagId {
  if (VALID_ENTITIES.has(entityCode)) {
    return TAG_OF_ENTITY[entityCode as EntityId];
  }
  return "GENIO";
}

function mapSpeakerId(name: string | null | undefined): string {
  const n = (name || "").toLowerCase();
  if (n.includes("antonio")) return "antonio";
  if (n.includes("elena")) return "elena";
  if (n.includes("maria")) return "maria";
  if (n.includes("piero") || n.includes("marco")) return "piero";
  if (n.includes("luca")) return "luca";
  return TEAM[0].id;
}

function mapSpeakers(item: BackendVideoItem): string[] {
  const raw = [...(item.participants ?? [])];
  if (item.host_name && !raw.includes(item.host_name)) raw.unshift(item.host_name);
  const mapped = Array.from(new Set(raw.map(mapSpeakerId)));
  return mapped.length > 0 ? mapped : ["luca"];
}

function buildChapters(
  item: BackendVideoItem,
  segments: TranscriptSegment[],
  backendChapters?: { t: number; title: string }[],
): Chapter[] {
  if (backendChapters && backendChapters.length > 0) {
    return backendChapters.map((c) => ({
      t: Math.max(0, Math.round(Number(c.t) || 0)),
      title: String(c.title || "").trim() || "Passaggio chiave",
    }));
  }
  if (segments.length === 0) {
    return [{ t: 0, title: item.category || "Registrazione" }];
  }
  const labels = ["Apertura e contesto", "Sviluppo concetti", "Esempi e pratica", "Chiusura e azioni"];
  const chapters: Chapter[] = [];
  const step = Math.max(1, Math.floor(segments.length / 4));
  for (let i = 0; i < segments.length; i += step) {
    const seg = segments[i];
    const idx = chapters.length;
    chapters.push({ t: idx === 0 ? 0 : seg.t, title: labels[idx] ?? `Sezione ${idx + 1}` });
    if (chapters.length >= 4) break;
  }
  return chapters;
}

export function adaptBackendVideo(
  item: BackendVideoItem,
  detail?: BackendVideoDetail | null,
): ArchiveVideo {
  const { stage, progress } = toStage(item.status);
  const speakers = mapSpeakers(item);
  const segments: TranscriptSegment[] = (detail?.segments ?? []).map((seg, idx) => ({
    t: Math.max(0, Math.round(seg.start_sec)),
    speaker: speakers[idx % speakers.length] ?? "luca",
    text: seg.text,
  }));

  /* Se il file è effettivamente salvato su disco (size > 0 e archiviato realmente),
     mostriamo lo stream reale; se è un record seed senza file fisico, lasciamo src
     undefined così il lettore di Nikita usa la scena call sincronizzata con la trascrizione. */
  const hasRealMedia =
    Boolean(item.stream_url) &&
    item.source !== "Seed" &&
    !item.id.startsWith("vid_zoom_");

  return {
    id: item.id,
    title: item.title,
    date: toDateIt(item.recorded_at ?? item.created_at),
    duration: Math.max(item.duration_seconds || 0, 10),
    source: `${item.source || "Upload"} · ${item.category || "Generale"}`,
    tags: [toTag(item.entity_code)],
    stage,
    progress,
    speakers,
    src: hasRealMedia ? item.stream_url : undefined,
    chapters: buildChapters(item, segments, detail?.chapters),
    transcript:
      segments.length > 0
        ? segments
        : item.ai_summary
          ? [{ t: 0, speaker: speakers[0] ?? "luca", text: item.ai_summary }]
          : [],
    comments: [],
  };
}

const backendItemsCache = new Map<string, BackendVideoItem>();
const backendDetailsCache = new Map<string, BackendVideoDetail>();
let liveArchiveCount = ARCHIVE_VIDEOS.length;
const countListeners = new Set<() => void>();
let pendingArchiveLoad: Promise<{
  videos: ArchiveVideo[];
  backendOnline: boolean;
  workerPaused: boolean;
}> | null = null;

export interface PendingVideoTarget {
  videoId: string;
  startSec?: number;
}

let pendingVideoTarget: PendingVideoTarget | null = null;
const videoTargetListeners = new Set<(target: PendingVideoTarget) => void>();

export function setPendingVideoTarget(target: PendingVideoTarget): void {
  pendingVideoTarget = target;
  for (const fn of videoTargetListeners) {
    fn(target);
  }
}

export function consumePendingVideoTarget(): PendingVideoTarget | null {
  const cur = pendingVideoTarget;
  pendingVideoTarget = null;
  return cur;
}

export function subscribePendingVideoTarget(listener: (target: PendingVideoTarget) => void): () => void {
  videoTargetListeners.add(listener);
  return () => {
    videoTargetListeners.delete(listener);
  };
}

export function getVideoArchiveCount(): number {
  return liveArchiveCount;
}

export function subscribeVideoArchiveCount(listener: () => void): () => void {
  countListeners.add(listener);
  return () => {
    countListeners.delete(listener);
  };
}

export function notifyVideoArchiveCount(count: number): void {
  if (count === liveArchiveCount) return;
  liveArchiveCount = count;
  for (const fn of countListeners) {
    fn();
  }
}

export async function loadBackendArchiveVideos(): Promise<{
  videos: ArchiveVideo[];
  backendOnline: boolean;
  workerPaused: boolean;
}> {
  if (pendingArchiveLoad) return pendingArchiveLoad;
  pendingArchiveLoad = (async () => {
    try {
      /* Lazy loading: 1 sola richiesta leggera all'apertura (invece di 86 chiamate parallele). */
      const { items, worker_paused } = await videoGateway.listVideos();
      backendItemsCache.clear();
      const lightweight = items.map((item) => {
        backendItemsCache.set(item.id, item);
        const cachedDetail = backendDetailsCache.get(item.id) ?? null;
        return adaptBackendVideo(item, cachedDetail);
      });

      /* Quando il backend è online mostriamo solo le serate reali (niente mockup locali). */
      notifyVideoArchiveCount(lightweight.length);
      return { videos: lightweight, backendOnline: true, workerPaused: worker_paused };
    } catch {
      notifyVideoArchiveCount(ARCHIVE_VIDEOS.length);
      return { videos: ARCHIVE_VIDEOS, backendOnline: false, workerPaused: false };
    } finally {
      pendingArchiveLoad = null;
    }
  })();
  return pendingArchiveLoad;
}

export async function loadBackendVideoDetailCached(videoId: string): Promise<ArchiveVideo | null> {
  if (!backendItemsCache.has(videoId)) return null;
  const cached = backendDetailsCache.get(videoId);
  if (cached) {
    return adaptBackendVideo(backendItemsCache.get(videoId)!, cached);
  }
  try {
    const detail = await videoGateway.getVideoDetail(videoId);
    backendDetailsCache.set(videoId, detail);
    return adaptBackendVideo(backendItemsCache.get(videoId) ?? detail, detail);
  } catch {
    return null;
  }
}

export async function searchBackendTranscripts(query: string): Promise<BackendVideoSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    return await videoGateway.searchTranscripts(q);
  } catch {
    return [];
  }
}

export async function ingestNewVideo(payload: ZoomIngestPayload): Promise<ArchiveVideo> {
  const created = await videoGateway.ingestZoomVideo(payload);
  return adaptBackendVideo(created, created);
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/** Chiede al backend JARVIS una risposta basata sul video; se il video è solo mock locale, fa Q&A locale sui segmenti. */
export async function askVideoQuestion(video: ArchiveVideo, question: string): Promise<VideoAskResponse> {
  const q = question.trim();
  try {
    return await videoGateway.askVideo(video.id, q);
  } catch {
    const tokens = q
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    const hits = video.transcript
      .map((seg) => ({
        seg,
        score: tokens.reduce((acc, tok) => acc + (seg.text.toLowerCase().includes(tok) ? 1 : 0), 0),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.seg);

    const chosen = hits.length > 0 ? hits : video.transcript.slice(0, 3);
    const citations = chosen.map((s) => ({
      start_sec: s.t,
      timecode: fmtSec(s.t),
      quote: s.text,
    }));
    const answer =
      chosen.length > 0
        ? `Passaggi rilevanti in «${video.title}»: ${chosen.map((s) => `[${fmtSec(s.t)}] ${s.text}`).join(" ")}`
        : "Nessuna trascrizione disponibile per rispondere a questa domanda.";

    return {
      video_id: video.id,
      question: q,
      mode: "fallback",
      answer,
      citations,
    };
  }
}

/** Genera testo formattato WhatsApp (riepilogo + capitoli + trascrizione) per invio ai partecipanti. */
export function buildWhatsAppExportText(video: ArchiveVideo): string {
  const lines: string[] = [
    `*${video.title}*`,
    `Data: ${video.date} · Fonte: ${video.source}`,
    "",
  ];

  if (video.chapters.length > 0) {
    lines.push("*Punti chiave / Capitoli:*");
    for (const ch of video.chapters) {
      lines.push(`• [${fmtSec(ch.t)}] ${ch.title}`);
    }
    lines.push("");
  }

  lines.push("*Trascrizione completa:*");
  if (video.transcript.length === 0) {
    lines.push("_(Trascrizione non ancora disponibile)_");
  } else {
    for (const seg of video.transcript) {
      lines.push(`[${fmtSec(seg.t)}] ${seg.text}`);
    }
  }

  lines.push("", "— Generato automaticamente da JARVIS · Comunità d'Aziende");
  return lines.join("\n");
}

export function downloadWhatsAppTranscriptFile(video: ArchiveVideo): string {
  const text = buildWhatsAppExportText(video);
  const safeName = video.title
    .toLowerCase()
    .replace(/[^a-z0-9àèéìòù]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  const filename = `trascrizione_${safeName || video.id}.txt`;
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
