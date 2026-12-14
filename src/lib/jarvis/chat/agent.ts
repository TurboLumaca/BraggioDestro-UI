import {
  PEOPLE,
  ROOMS,
  addNote,
  bookDesk,
  findMeeting,
  getNoteView,
  listBookings,
  listMeetings,
  otherBookingsOnDesk,
} from "./connectors";
import { parseRequest } from "./parser";
import { fmtDateHuman, fmtMinutes, fmtRange, isoDate } from "./time";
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

interface ClauseResult {
  steps: ToolStep[];
  bubbles: Bubble[];
  lines: string[];
}

/* Una sola richiesta semplice: una prenotazione, una nota, oppure entrambe. */
function runClause(text: string): ClauseResult {
  const parsed = parseRequest(text, PEOPLE);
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

  return { steps, bubbles, lines };
}

/*
  ── Richieste con più compiti ───────────────────────────────────────────
  Una frase può contenere più azioni («prenota …; poi aggiungi una nota …»)
  oppure un'azione composta che il gestionale chiama «routine»: Braggio Destro la
  scompone in compiti, li esegue uno dopo l'altro e ogni compito produce
  una sua bolla, così si possono aprire più finestre insieme.
*/
const DATE_WORD = /\b(dopodomani|domani|ieri)\b/i;

/** Azioni composte: da una frase sola a più compiti. */
function expandRoutine(text: string): string[] | null {
  const when = DATE_WORD.exec(text)?.[1] ?? "";
  const at = when ? ` ${when}` : "";
  if (/\b(prepar\w*|organizz\w*|sistem\w*|pianific\w*)\b[^.]*\b(giornata|giorno)\b/i.test(text)) {
    return [
      `prenota una postazione in sala rossa${at} dalle 9 alle 11:30`,
      `prenota la stanzetta grigia${at} dalle 14 alle 16`,
      `aggiungi una nota alla riunione${at} con Antonio Colucci: preparare l'ordine del giorno e rivedere il budget`,
    ];
  }
  if (/\b(prepar\w*|organizz\w*)\b[^.]*\b(riunion\w*|incontr\w*)\b[^.]*Russo/i.test(text)) {
    return [
      `prenota una postazione in sala rossa${at} dalle 11 alle 12:30`,
      `prenota la stanzetta grigia${at} dalle 9 alle 10:30`,
      `aggiungi una nota alla riunione${at} dalle 11:30 alle 12:30 con Studio Russo: portare la fattura FT-2026-119 e il preventivo aggiornato`,
    ];
  }
  if (/\b(prepar\w*|organizz\w*)\b[^.]*\b(riunion\w*|incontr\w*)\b[^.]*Antonio/i.test(text)) {
    return [
      `prenota una postazione in sala rossa${at} dalle 9 alle 10`,
      `aggiungi una nota alla riunione${at} con Antonio Colucci: portare i numeri dell'occupazione postazioni`,
      `aggiungi una nota alla riunione${at} con Elena Bartoloni: allineare i dati del monitor prima di sentire Antonio`,
    ];
  }
  return null;
}

/** Spezza la frase dove comincia un nuovo compito. */
function splitClauses(text: string): string[] {
  const parts = text
    .split(/\s*;\s*|\s*,?\s+\b(?:e\s+)?poi\b\s*|\s+e\s+(?=(?:prenota\w*|riserva\w*|aggiungi\w*|metti\w*|annota\w*)\b)/i)
    .map((t) => t.trim())
    .filter(Boolean);
  if (parts.length < 2) return [text];
  /* Il giorno detto in un compito vale anche per gli altri che non ne hanno uno. */
  const when = DATE_WORD.exec(text)?.[1];
  return parts.map((p) => (when && !DATE_WORD.test(p) ? `${p} ${when}` : p));
}

/*
  Uovo di Pasqua «AA»: due bolle che puntano a dati veri del gestionale
  (la prima prenotazione e la prima nota di oggi), così aprendole si vede
  esattamente quello che mostra l'anteprima.
*/
function demoBubbles(): Bubble[] {
  const today = isoDate(0);
  const out: Bubble[] = [];
  const booking = listBookings().find((b) => b.date === today && b.status === "confermata");
  if (booking) {
    out.push({
      id: bubbleId(),
      kind: "booking",
      area: "collaboratori",
      bookingId: booking.id,
      preview: {
        roomName: booking.roomName,
        deskLabel: booking.deskLabel,
        date: booking.date,
        start: booking.start,
        end: booking.end,
        others: otherBookingsOnDesk(booking),
      },
    });
  }
  for (const mt of listMeetings().filter((m) => m.date === today && m.noteCount > 0)) {
    const view = getNoteView(mt.id, null);
    const note = view?.notes[0];
    if (!view || !note) continue;
    out.push({
      id: bubbleId(),
      kind: "meeting-note",
      area: "riunioni",
      meetingId: mt.id,
      noteId: note.id,
      preview: {
        meetingTitle: mt.title,
        date: mt.date,
        start: mt.start,
        end: mt.end,
        attendees: mt.attendees,
        noteText: note.text,
      },
    });
    break;
  }
  return out;
}

export function runAgent(input: {
  text: string;
  area: Area;
  attachments: AttachmentMeta[];
}): ChatResponse {
  if (input.text.trim().toUpperCase() === "AA") {
    return {
      reply:
        "Ecco la simulazione grafica richiesta: qui sotto vedi il registro attività multi-agente e più bolle operative pronte da aprire insieme.",
      steps: [],
      activityLog: true,
      bubbles: demoBubbles(),
    };
  }

  const routine = expandRoutine(input.text);
  const clauses = routine ?? splitClauses(input.text);

  const steps: ToolStep[] = [];
  const bubbles: Bubble[] = [];
  const lines: string[] = [];

  if (clauses.length === 1) {
    const r = runClause(clauses[0]);
    steps.push(...r.steps);
    bubbles.push(...r.bubbles);
    lines.push(...r.lines);
  } else {
    lines.push(`Ho diviso la richiesta in ${clauses.length} compiti.`);
    clauses.forEach((c, i) => {
      const r = runClause(c);
      steps.push(...r.steps);
      bubbles.push(...r.bubbles);
      if (r.lines.length === 0) lines.push(`${i + 1}. Non ho capito questo compito: «${c}».`);
      else lines.push(...r.lines.map((l) => `${i + 1}. ${l}`));
    });
    if (bubbles.length > 1) lines.push(`Le ${bubbles.length} bolle si aprono tutte insieme con «Apri tutte».`);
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
