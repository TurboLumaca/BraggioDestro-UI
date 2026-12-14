/*
  GATEWAY VIDEO · Collegamento al backend FastAPI (jarvis-alpha) via proxy /api/v1.
  Gestisce login automatico demo (se non esiste ancora una sessione cookie HttpOnly),
  elenco video, dettaglio con segmenti trascrizione, ricerca full-text e ingestione Zoom/Upload.
*/

export interface BackendVideoItem {
  id: string;
  title: string;
  entity_code: string;
  source: string;
  category: string;
  archive_path: string | null;
  zoom_meeting_id: string | null;
  host_name: string | null;
  participants: string[];
  recorded_at: string | null;
  duration_seconds: number;
  file_size_bytes: number;
  status: string;
  priority: number;
  error_message: string | null;
  processing_seconds: number | null;
  realtime_factor: number | null;
  ai_summary: string | null;
  ai_tags: string[];
  assigned_tutor_id: string | null;
  stream_url: string;
  created_at: string;
}

export interface BackendVideoSegment {
  id?: string;
  start_sec: number;
  end_sec: number;
  timecode?: string;
  text: string;
}

export interface BackendVideoChapter {
  t: number;
  title: string;
}

export interface BackendVideoDetail extends BackendVideoItem {
  segments: BackendVideoSegment[];
  chapters?: BackendVideoChapter[];
}

export interface BackendVideoSearchHit {
  video_id: string;
  title: string;
  category?: string;
  start_sec: number;
  end_sec: number;
  timecode: string;
  text: string;
}

export interface ZoomIngestPayload {
  topic: string;
  entity_code?: string;
  category?: string;
  host_name?: string;
  participants?: string;
  file?: File | null;
}

export interface VideoAskCitation {
  start_sec: number;
  timecode: string;
  quote: string;
}

export interface VideoAskResponse {
  video_id: string;
  question: string;
  mode: "live" | "fallback";
  answer: string;
  key_concepts?: string[];
  practical_takeaway?: string | null;
  citations: VideoAskCitation[];
  provider?: string | null;
  model?: string | null;
  context_strategy?: string | null;
  fallback_reason?: string | null;
}

export interface VideoOverviewCitation {
  video_id: string;
  video_title: string;
  start_sec: number;
  timecode: string;
  quote: string;
}

export interface VideoOverviewResponse {
  query: string;
  mode: "live" | "fallback";
  summary: string;
  key_points: string[];
  citations: VideoOverviewCitation[];
  total_hits: number;
  total_videos: number;
}

const DEMO_EMAIL = process.env.NEXT_PUBLIC_JARVIS_DEMO_EMAIL ?? "owner@jarvis.local";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_JARVIS_DEMO_PASSWORD ?? "JarvisOwner2026!";

export class HttpVideoGateway {
  private authPromise: Promise<boolean> | null = null;

  /** Effettua login demo OWNER se il browser non ha ancora il cookie jarvis_session. */
  async ensureSession(): Promise<boolean> {
    if (this.authPromise) return this.authPromise;
    this.authPromise = (async () => {
      try {
        const me = await fetch("/api/v1/auth/me", { credentials: "include" });
        if (me.ok) return true;
        const login = await fetch("/api/v1/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
        });
        return login.ok;
      } catch {
        return false;
      } finally {
        this.authPromise = null;
      }
    })();
    return this.authPromise;
  }

  private async request<T>(input: string, init?: RequestInit): Promise<T> {
    let res = await fetch(input, { credentials: "include", ...init });
    if (res.status === 401) {
      const ok = await this.ensureSession();
      if (ok) {
        res = await fetch(input, { credentials: "include", ...init });
      }
    }
    if (!res.ok) {
      throw new Error(`Backend video HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  async listVideos(): Promise<{ items: BackendVideoItem[]; worker_paused: boolean }> {
    return this.request<{ items: BackendVideoItem[]; worker_paused: boolean }>("/api/v1/videos");
  }

  async getVideoDetail(id: string): Promise<BackendVideoDetail> {
    return this.request<BackendVideoDetail>(`/api/v1/videos/${encodeURIComponent(id)}`);
  }

  async searchTranscripts(q: string): Promise<BackendVideoSearchHit[]> {
    const data = await this.request<{ items?: BackendVideoSearchHit[] } | BackendVideoSearchHit[]>(
      `/api/v1/videos/search?q=${encodeURIComponent(q)}`,
    );
    return Array.isArray(data) ? data : (data.items ?? []);
  }

  async ingestZoomVideo(payload: ZoomIngestPayload): Promise<BackendVideoDetail> {
    const fd = new FormData();
    fd.append("topic", payload.topic);
    fd.append("entity_code", payload.entity_code ?? "GENIO_SRL");
    fd.append("category", payload.category ?? "Riunione Operativa");
    if (payload.host_name) fd.append("host_name", payload.host_name);
    if (payload.participants) fd.append("participants", payload.participants);
    fd.append("process_now", "true");
    if (payload.file) fd.append("file", payload.file);

    return this.request<BackendVideoDetail>("/api/v1/videos/zoom-ingest", {
      method: "POST",
      body: fd,
    });
  }

  async askVideo(videoId: string, question: string): Promise<VideoAskResponse> {
    return this.request<VideoAskResponse>(`/api/v1/videos/${encodeURIComponent(videoId)}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
  }

  async getSearchOverview(query: string, limit = 40): Promise<VideoOverviewResponse> {
    return this.request<VideoOverviewResponse>("/api/v1/videos/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, limit }),
    });
  }

  async generateVideoHandoutPdf(videoId: string): Promise<{
    handout_id: string;
    slug: string;
    pdf_url: string;
    title: string;
  }> {
    const created = await this.request<{ id: string; slug: string; title: string }>(
      "/api/v1/handouts/from-transcript",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_id: videoId }),
      },
    );
    await this.request(`/api/v1/handouts/${encodeURIComponent(created.id)}/render-pdf`, {
      method: "POST",
    });
    return {
      handout_id: created.id,
      slug: created.slug,
      pdf_url: `/api/v1/handouts/public/${encodeURIComponent(created.slug)}/pdf`,
      title: created.title,
    };
  }
}

export const videoGateway = new HttpVideoGateway();
