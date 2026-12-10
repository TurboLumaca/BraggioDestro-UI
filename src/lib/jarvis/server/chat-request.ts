import { AREAS, type Area, type AttachmentMeta, type ChatRequest } from "@/lib/jarvis/chat/types";

const AREA_IDS = new Set<string>(AREAS.map((a) => a.id));
const MAX_TEXT = 4000;
const MAX_ATTACHMENTS = 10;

/** Controlla il corpo di POST /api/chat. Restituisce null se non è valido. */
export function parseChatRequest(raw: unknown): ChatRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.text !== "string" || !b.text.trim() || b.text.length > MAX_TEXT) return null;
  if (typeof b.area !== "string" || !AREA_IDS.has(b.area)) return null;
  const attachments: AttachmentMeta[] = Array.isArray(b.attachments)
    ? b.attachments
        .filter(
          (a): a is AttachmentMeta =>
            !!a && typeof a.name === "string" && typeof a.size === "number" && typeof a.type === "string",
        )
        .slice(0, MAX_ATTACHMENTS)
    : [];
  return { text: b.text.trim(), area: b.area as Area, attachments };
}
