import { runAgent } from "@/lib/jarvis/chat/agent";
import type { ChatRequest, ChatResponse, ToolStep } from "@/lib/jarvis/chat/types";

/*
  CONTROLLER lato server. La route /api/chat valida la richiesta e la passa qui.
  Di default inoltra la domanda al backend reale FastAPI di JARVIS
  (http://127.0.0.1:8000/api/v1/assistant/chat) autenticandosi lato server come
  OWNER, e traduce la risposta nel contratto ChatResponse della UI.
  Se il backend non è raggiungibile, ripiega in modo trasparente su runAgent().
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
            ? "Risposta elaborata dal backend JARVIS con accesso ai dati reali e alle 83 serate."
            : "Risposta generata in modalità locale sul database JARVIS.",
    },
  ];

  return {
    reply: replyText,
    steps,
    bubbles: [],
  };
}

async function callCustomBackend(url: string, request: ChatRequest): Promise<ChatResponse> {
  const token = process.env.JARVIS_BACKEND_TOKEN;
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
  const customBackend = process.env.JARVIS_BACKEND_URL;
  if (customBackend) return callCustomBackend(customBackend, request);

  /* Prima scelta: backend reale FastAPI (jarvis-alpha) con OpenRouter + FTS5 sulle 83 serate. */
  const realReply = await callFastApiAssistant(DEFAULT_FASTAPI_BASE, request);
  if (realReply) return realReply;

  /* Fallback offline se il backend FastAPI non è acceso. */
  await sleep(500);
  return runAgent(request);
}
