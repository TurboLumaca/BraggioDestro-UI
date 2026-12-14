import { runAgent } from "@/lib/jarvis/chat/agent";
import type { ChatRequest, ChatResponse } from "@/lib/jarvis/chat/types";

/*
  CONTROLLER lato server. La route /api/chat valida la richiesta e la passa
  qui. Se JARVIS_CHAT_URL è impostato la domanda va al backend vero (con
  JARVIS_CHAT_TOKEN, che resta sul server e non arriva mai al browser);
  altrimenti risponde il motore simulato. Il contratto è sempre ChatRequest
  in ingresso e ChatResponse in uscita.
*/
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class BackendUnavailableError extends Error {}

async function callBackend(url: string, request: ChatRequest): Promise<ChatResponse> {
  const token = process.env.JARVIS_CHAT_TOKEN;
  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/$/, "")}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new BackendUnavailableError("Il backend non risponde.");
  }
  if (!res.ok) throw new BackendUnavailableError(`Il backend ha risposto ${res.status}.`);
  return (await res.json()) as ChatResponse;
}

export async function answerChat(request: ChatRequest): Promise<ChatResponse> {
  /* Variabile propria della chat: JARVIS_BACKEND_URL / JARVIS_VIDEO_API_URL servono al proxy dei video. */
  const backend = process.env.JARVIS_CHAT_URL;
  if (backend) return callBackend(backend, request);
  /* Piccola attesa: nella versione reale è il tempo del modello. */
  await sleep(700);
  return runAgent(request);
}
