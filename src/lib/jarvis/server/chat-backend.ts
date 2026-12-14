import { runAgent } from "@/lib/jarvis/chat/agent";
import type { ChatRequest, ChatResponse, ToolStep, VideoSourceLink } from "@/lib/jarvis/chat/types";

/*
  CONTROLLER lato server. La route /api/chat valida la richiesta e la passa qui.
  Se JARVIS_CHAT_URL è impostato usa quel gateway diretto; altrimenti inoltra
  al backend reale FastAPI di JARVIS (http://127.0.0.1:8000/api/v1/assistant/chat)
  e ripiega su runAgent() se offline.
*/
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class BackendUnavailableError extends Error {}

const DEFAULT_FASTAPI_BASE = process.env.JARVIS_API_BASE_URL ?? "http://127.0.0.1:8000";
const DEMO_EMAIL = process.env.NEXT_PUBLIC_JARVIS_DEMO_EMAIL ?? "owner@jarvis.local";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_JARVIS_DEMO_PASSWORD ?? "JarvisOwner2026!";

let cachedSessionCookie: string | null = null;

async function loginFastApiSession(baseUrl: string): Promise<string | null> {
  try {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const setCookie = res.headers.get("set-cookie");
    if (!setCookie) return null;
    const match = setCookie.match(/jarvis_session=[^;]+/);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

async function callFastApiAssistant(baseUrl: string, request: ChatRequest): Promise<ChatResponse | null> {
  const cleanBase = baseUrl.replace(/\/$/, "");
  if (!cachedSessionCookie) {
    cachedSessionCookie = await loginFastApiSession(cleanBase);
  }
  if (!cachedSessionCookie) return null;

  const sendOnce = async (cookie: string) =>
    fetch(`${cleanBase}/api/v1/assistant/chat`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie,
      },
      body: JSON.stringify({ message: request.text }),
      signal: AbortSignal.timeout(55_000),
    });

  let res: Response;
  try {
    res = await sendOnce(cachedSessionCookie);
    if (res.status === 401 || res.status === 403) {
      cachedSessionCookie = await loginFastApiSession(cleanBase);
      if (!cachedSessionCookie) return null;
      res = await sendOnce(cachedSessionCookie);
    }
  } catch {
    return null;
  }

  if (!res.ok) return null;

  const payload = (await res.json()) as {
    message?: {
      content?: string;
      metadata?: {
        mode?: string;
        provider?: string;
        model?: string;
        fonte?: string;
        tools_used?: string[];
        sources?: Array<{ video_id?: string; title?: string; timecode?: string; start_sec?: number }>;
      } | null;
    };
    quota_warning?: string | null;
  };

  const replyText = (payload.message?.content ?? "").trim();
  if (!replyText) return null;

  const meta = payload.message?.metadata ?? {};
  const isLive = meta.mode === "live";
  const modelLabel = meta.model ? meta.model.split("/").pop()?.replace(":free", "") : null;
  const steps: ToolStep[] = [
    {
      tool: "jarvis_backend",
      label: isLive
        ? `AI live${modelLabel ? ` · ${modelLabel}` : ""}`
        : `Archivio locale${meta.fonte ? ` · ${meta.fonte}` : ""}`,
      status: isLive ? "ok" : "avviso",
      detail:
        meta.tools_used && meta.tools_used.length > 0
          ? `Strumenti consultati: ${meta.tools_used.join(", ")}`
          : isLive
            ? "Risposta elaborata dal backend Braggio Destro con accesso ai dati reali e alle 83 serate."
            : "Risposta generata in modalità locale sul database Braggio Destro.",
    },
  ];

  const parseTimecodeToSec = (tc: string | undefined): number => {
    if (!tc) return 0;
    const parts = tc.split(":").map((p) => Number.parseInt(p, 10));
    if (parts.some((n) => Number.isNaN(n))) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  };

  const videoLinks: VideoSourceLink[] = (meta.sources ?? [])
    .filter((s): s is { video_id: string; title?: string; timecode?: string; start_sec?: number } => Boolean(s?.video_id))
    .map((s) => ({
      videoId: s.video_id,
      title: s.title || s.video_id,
      timecode: s.timecode || "00:00",
      startSec: typeof s.start_sec === "number" && s.start_sec > 0 ? s.start_sec : parseTimecodeToSec(s.timecode),
    }));

  return {
    reply: replyText,
    steps,
    bubbles: [],
    videoLinks: videoLinks.length > 0 ? videoLinks : undefined,
  };
}

async function callBackend(url: string, request: ChatRequest): Promise<ChatResponse> {
  const token = process.env.JARVIS_CHAT_TOKEN ?? process.env.JARVIS_BACKEND_TOKEN;
  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/$/, "")}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new BackendUnavailableError("Il backend non risponde.");
  }
  if (!res.ok) throw new BackendUnavailableError(`Il backend ha risposto ${res.status}.`);
  return (await res.json()) as ChatResponse;
}

export async function answerChat(request: ChatRequest): Promise<ChatResponse> {
  const chatUrl = process.env.JARVIS_CHAT_URL;
  if (chatUrl) return callBackend(chatUrl, request);

  const apiBase = process.env.JARVIS_API_BASE_URL ?? process.env.JARVIS_BACKEND_URL ?? DEFAULT_FASTAPI_BASE;

  /* Prima scelta: backend reale FastAPI (jarvis-alpha) con OpenRouter + FTS5 sulle 83 serate. */
  const realReply = await callFastApiAssistant(apiBase, request);
  if (realReply) return realReply;

  /* Fallback offline se il backend FastAPI non è acceso. */
  await sleep(500);
  return runAgent(request);
}
