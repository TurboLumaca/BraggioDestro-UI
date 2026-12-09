import {
  PEOPLE,
  ROOMS,
  addNote,
  bookDesk,
  findMeeting,
  otherBookingsOnDesk,
} from "./connectors";
import { parseRequest } from "./parser";
import { fmtDateHuman, fmtMinutes, fmtRange } from "./time";
import type { Area, AttachmentMeta, Bubble, ChatResponse, ToolStep } from "./types";

/*
  ── Agente simulato ─────────────────────────────────────────────────────
  Stessa forma che avrà con il modello vero: riceve il messaggio e l'area,
  chiama i connettori come tool e restituisce testo, passi eseguiti e bolle.
*/

let bubbleSeq = 0;
const bubbleId = () => `b-${Date.now().toString(36)}-${++bubbleSeq}`;

const FALLBACK: Record<Area, string> = {
  soldi:
    "Su Soldi per ora non posso fare nulla. Posso prenotare postazioni e aggiungere note alle riunioni: scegli Collaboratori o Riunioni e scrivimi la richiesta.",
  collaboratori:
    "Qui posso prenotare postazioni. Prova con «prenotami una postazione in sala rossa dalle 9 alle 11:30».",
  riunioni:
    "Qui posso aggiungere note a una riunione. Prova con «metti come nota per la riunione delle 10 con Antonio Colucci che dobbiamo rivedere il budget».",
  progetti:
    "Su Progetti per ora non posso fare nulla. Posso prenotare postazioni e aggiungere note alle riunioni: scegli Collaboratori o Riunioni e scrivimi la richiesta.",
};

export function runAgent(input: {
  text: string;
  area: Area;
  attachments: AttachmentMeta[];
}): ChatResponse {
  const parsed = parseRequest(input.text, PEOPLE);
  const steps: ToolStep[] = [];
  const bubbles: Bubble[] = [];
  const lines: string[] = [];

  /* ── Prenotazione postazione ── */
  if (parsed.booking) {
    const b = parsed.booking;
    const room = ROOMS.find((r) => r.id === b.roomId);
    if (!room) {
      lines.push(`In quale stanza? Ho ${ROOMS.map((r) => r.name).join(" e ")}.`);
    } else if (b.start == null || b.end == null) {
      lines.push(`In che fascia oraria vuoi la postazione in ${room.name}? Per esempio «dalle 9 alle 11:30».`);
    } else {
      const res = bookDesk({ roomId: room.id, date: b.date, start: b.start, end: b.end });
      const when = `${fmtDateHuman(b.date)}, ${fmtRange(b.start, b.end)}`;
      if (res.ok) {
        const desk = res.room.desks.find((d) => d.id === res.booking.deskId)!;
        const taken = res.skipped.length
          ? ` ${res.skipped.join(" e ")} ${res.skipped.length > 1 ? "erano occupate" : "era occupata"} nella fascia.`
          : "";
        steps.push({
          tool: "prenota_postazione",
          label: "Prenotazione postazione",
          status: "ok",
          detail: `${res.room.name}, ${desk.label}, ${when}`,
        });
        lines.push(
          `Ho prenotato la postazione ${desk.label} in ${res.room.name}, ${fmtDateHuman(b.date)} dalle ${fmtMinutes(b.start)} alle ${fmtMinutes(b.end)}.${taken}` +
            (b.endAssumed ? " Non hai indicato la fine, quindi ho messo un'ora." : ""),
        );
        bubbles.push({
          id: bubbleId(),
          kind: "booking",
          area: "collaboratori",
          bookingId: res.booking.id,
          preview: {
            roomName: res.room.name,
            deskLabel: desk.label,
            date: b.date,
            start: b.start,
            end: b.end,
            others: otherBookingsOnDesk(res.booking),
          },
        });
      } else {
        steps.push({
          tool: "prenota_postazione",
          label: "Prenotazione postazione",
          status: "errore",
          detail: `${res.room.name}, nessuna postazione libera, ${when}`,
        });
        const alt = res.alternatives[0];
        lines.push(
          `In ${res.room.name} non c'è nessuna postazione libera ${fmtDateHuman(b.date)} dalle ${fmtMinutes(b.start)} alle ${fmtMinutes(b.end)}.` +
            (alt ? ` In ${alt.room.name} è libera la ${alt.deskId}: dimmi se la prenoto.` : ""),
        );
      }
    }
  }

  /* ── Nota su una riunione ── */
  if (parsed.note) {
    const n = parsed.note;
    const meeting = findMeeting({ date: n.date, start: n.start, end: n.end, attendee: n.person });
    if (!meeting) {
      const who = n.person ? ` con ${n.person}` : "";
      const at = n.start != null && n.end != null ? ` alle ${fmtRange(n.start, n.end)}` : "";
      steps.push({
        tool: "aggiungi_nota_riunione",
        label: "Nota sulla riunione",
        status: "errore",
        detail: `Nessuna riunione${who}${at}`,
      });
      lines.push(`Non trovo nessuna riunione ${fmtDateHuman(n.date)}${who}${at}, quindi la nota non è stata aggiunta.`);
    } else if (!n.text) {
      lines.push(
        `Ho trovato «${meeting.title}» (${fmtDateHuman(meeting.date)}, ${fmtRange(meeting.start, meeting.end)}). Cosa scrivo nella nota?`,
      );
    } else {
      const note = addNote(meeting.id, n.text)!;
      steps.push({
        tool: "aggiungi_nota_riunione",
        label: "Nota sulla riunione",
        status: "ok",
        detail: `${meeting.title}, ${fmtDateHuman(meeting.date)}, ${fmtRange(meeting.start, meeting.end)}`,
      });
      lines.push(
        `Ho aggiunto la nota alla riunione «${meeting.title}» (${fmtDateHuman(meeting.date)}, ${fmtRange(meeting.start, meeting.end)}).`,
      );
      bubbles.push({
        id: bubbleId(),
        kind: "meeting-note",
        area: "riunioni",
        meetingId: meeting.id,
        noteId: note.id,
        preview: {
          meetingTitle: meeting.title,
          date: meeting.date,
          start: meeting.start,
          end: meeting.end,
          attendees: meeting.attendees,
          noteText: note.text,
        },
      });
    }
  }

  if (lines.length === 0) lines.push(FALLBACK[input.area]);

  if (input.attachments.length > 0) {
    const names = input.attachments.map((a) => a.name).join(", ");
    lines.push(
      `Allegati ricevuti: ${names}. Per ora li tengo con il messaggio ma non li leggo.`,
    );
  }

  return { reply: lines.join("\n"), steps, bubbles };
}
