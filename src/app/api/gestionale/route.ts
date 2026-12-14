import { NextResponse } from "next/server";
import { applyOp, getBookingView, getNoteView, listAgenda, listBookings, listMeetings, resetStore } from "@/lib/jarvis/chat/connectors";
import type { GestionaleOp } from "@/lib/jarvis/chat/types";

export const dynamic = "force-dynamic";

/* GET /api/gestionale?kind=booking&id=… | kind=meeting-note&id=<riunione>&note=<nota>
   Modello completo della vista che si apre ingrandendo una bolla.
   kind=bookings | meetings | agenda: elenchi per le schermate della mappa. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const id = url.searchParams.get("id") ?? "";

  if (kind === "bookings") return NextResponse.json(listBookings());
  if (kind === "meetings") return NextResponse.json(listMeetings());
  if (kind === "agenda") return NextResponse.json(listAgenda());
  if (kind === "booking") {
    const view = getBookingView(id);
    return view
      ? NextResponse.json(view)
      : NextResponse.json({ error: "Prenotazione non trovata." }, { status: 404 });
  }
  if (kind === "meeting-note") {
    const view = getNoteView(id, url.searchParams.get("note"));
    return view
      ? NextResponse.json(view)
      : NextResponse.json({ error: "Riunione non trovata." }, { status: 404 });
  }
  return NextResponse.json({ error: "Tipo di vista non valido." }, { status: 400 });
}

const isIsoDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMinute = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 24 * 60;

function isOp(raw: unknown): raw is GestionaleOp {
  if (!raw || typeof raw !== "object") return false;
  const o = raw as Record<string, unknown>;
  switch (o.op) {
    case "cancel-booking":
      return typeof o.bookingId === "string";
    case "add-note":
      return typeof o.meetingId === "string" && typeof o.text === "string" && o.text.length <= 2000;
    case "delete-note":
      return typeof o.noteId === "string";
    case "book-desk":
      return (
        typeof o.roomId === "string" &&
        typeof o.deskId === "string" &&
        isIsoDate(o.date) &&
        isMinute(o.start) &&
        isMinute(o.end)
      );
    case "move-meeting":
      return (
        typeof o.meetingId === "string" &&
        isIsoDate(o.date) &&
        isMinute(o.start) &&
        (o.place === undefined || (typeof o.place === "string" && o.place.length <= 80))
      );
    default:
      return false;
  }
}

/* DELETE /api/gestionale: ripristina i dati demo. */
export async function DELETE() {
  resetStore();
  return NextResponse.json({ ok: true });
}

/* POST /api/gestionale: azioni fatte direttamente dalle viste (annulla, nota). */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo della richiesta non valido." }, { status: 400 });
  }
  if (!isOp(raw)) return NextResponse.json({ error: "Operazione non valida." }, { status: 400 });
  const res = applyOp(raw);
  return NextResponse.json(res, { status: res.ok ? 200 : 404 });
}
