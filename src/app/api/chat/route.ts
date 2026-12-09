import { NextResponse } from "next/server";
import { runAgent } from "@/lib/jarvis/chat/agent";
import { AREAS, type Area, type AttachmentMeta, type ChatRequest } from "@/lib/jarvis/chat/types";

export const dynamic = "force-dynamic";

const AREA_IDS = new Set<string>(AREAS.map((a) => a.id));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseBody(raw: unknown): ChatRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.text !== "string" || !b.text.trim() || b.text.length > 4000) return null;
  if (typeof b.area !== "string" || !AREA_IDS.has(b.area)) return null;
  const attachments: AttachmentMeta[] = Array.isArray(b.attachments)
    ? b.attachments
        .filter(
          (a): a is AttachmentMeta =>
            !!a && typeof a.name === "string" && typeof a.size === "number" && typeof a.type === "string",
        )
        .slice(0, 10)
    : [];
  return { text: b.text.trim(), area: b.area as Area, attachments };
}

/* POST /api/chat: un messaggio di Luca → risposta, passi eseguiti e bolle. */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo della richiesta non valido." }, { status: 400 });
  }
  const body = parseBody(raw);
  if (!body) {
    return NextResponse.json({ error: "Messaggio o area non validi." }, { status: 400 });
  }
  /* Piccola attesa: nella versione reale è il tempo del modello. */
  await sleep(700);
  return NextResponse.json(runAgent(body));
}
