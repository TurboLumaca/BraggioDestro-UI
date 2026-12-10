import { NextResponse } from "next/server";
import { BackendUnavailableError, answerChat } from "@/lib/jarvis/server/chat-backend";
import { parseChatRequest } from "@/lib/jarvis/server/chat-request";

export const dynamic = "force-dynamic";

/* POST /api/chat: un messaggio di Luca → risposta, passi eseguiti e bolle. */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo della richiesta non valido." }, { status: 400 });
  }
  const body = parseChatRequest(raw);
  if (!body) return NextResponse.json({ error: "Messaggio o area non validi." }, { status: 400 });
  try {
    return NextResponse.json(await answerChat(body));
  } catch (e) {
    if (e instanceof BackendUnavailableError) {
      return NextResponse.json({ error: e.message }, { status: 502 });
    }
    throw e;
  }
}
