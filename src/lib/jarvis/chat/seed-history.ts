import type { Area, ChatMessage } from "./types";
import { fmtDateHuman, fmtMinutes, fmtRange, isoDate } from "./time";

/*
  Interazioni precedenti mostrate al primo accesso, così la chat unica non
  parte vuota. Le due bolle puntano ai dati di partenza del gestionale
  (bk-seed-1 e nt-seed-1, vedi connectors.ts).
*/

function at(offsetDays: number, h: number, min: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, min, 0, 0);
  return d.toISOString();
}

export function seedHistory(): ChatMessage[] {
  const yesterday = isoDate(-1);
  const sentAt = new Date(at(-1, 12, 0));

  return [
    {
      id: "seed-u1",
      role: "user",
      area: "soldi",
      text: "Com'è messa la fattura per lo Studio Russo?",
      attachments: [],
      at: at(-1, 8, 41),
    },
    {
      id: "seed-a1",
      role: "assistant",
      area: "soldi",
      text:
        "La fattura FT-2026-119 (860,00 €, emessa il 01/12/2026) risulta in invio al Sistema di Interscambio. Non è ancora stata accettata.\nFonte: fatture SDI recenti.",
      steps: [],
      bubbles: [],
      at: at(-1, 8, 41),
    },
    {
      id: "seed-u2",
      role: "user",
      area: "collaboratori",
      text: "Prenotami una postazione in sala rossa dalle 9 alle 12:30",
      attachments: [],
      at: at(-1, 8, 52),
    },
    {
      id: "seed-a2",
      role: "assistant",
      area: "collaboratori",
      text: `Ho prenotato la postazione R1 in Sala rossa, ${fmtDateHuman(yesterday, sentAt)} dalle ${fmtMinutes(540)} alle ${fmtMinutes(750)}.`,
      steps: [
        {
          tool: "prenota_postazione",
          label: "Prenotazione postazione",
          status: "ok",
          detail: `Sala rossa, R1, oggi, ${fmtRange(540, 750)}`,
        },
      ],
      bubbles: [
        {
          id: "seed-b1",
          kind: "booking",
          area: "collaboratori",
          bookingId: "bk-seed-1",
          preview: { roomName: "Sala rossa", deskLabel: "R1", date: yesterday, start: 540, end: 750, others: [] },
        },
      ],
      at: at(-1, 8, 52),
    },
    {
      id: "seed-u3",
      role: "user",
      area: "riunioni",
      text:
        "Metti come nota per la riunione delle 16:30 con Elena Bartoloni che dobbiamo chiudere la lista dei punti aperti sul monitor entro venerdì",
      attachments: [],
      at: at(-1, 17, 5),
    },
    {
      id: "seed-a3",
      role: "assistant",
      area: "riunioni",
      text: `Ho aggiunto la nota alla riunione «Revisione Monitor Braggio 2.0» (oggi, ${fmtRange(990, 1050)}).`,
      steps: [
        {
          tool: "aggiungi_nota_riunione",
          label: "Nota sulla riunione",
          status: "ok",
          detail: `Revisione Monitor Braggio 2.0, oggi, ${fmtRange(990, 1050)}`,
        },
      ],
      bubbles: [
        {
          id: "seed-b2",
          kind: "meeting-note",
          area: "riunioni",
          meetingId: `mt-${yesterday}-3`,
          noteId: "nt-seed-1",
          preview: {
            meetingTitle: "Revisione Monitor Braggio 2.0",
            date: yesterday,
            start: 990,
            end: 1050,
            attendees: ["Elena Bartoloni"],
            noteText: "Chiudere la lista dei punti aperti sul monitor entro venerdì.",
          },
        },
      ],
      at: at(-1, 17, 5),
    },
    {
      id: "seed-u4",
      role: "user",
      area: "progetti",
      text: "Qual è lo stato del rilascio Monitor Braggio 2.0?",
      attachments: [],
      at: at(-1, 18, 10),
    },
    {
      id: "seed-a4",
      role: "assistant",
      area: "progetti",
      text: "Il progetto «Monitor Braggio 2.0» è all'85%: restano da chiudere due verifiche operative con Elena Bartoloni prima del passaggio in produzione.",
      steps: [],
      bubbles: [],
      at: at(-1, 18, 10),
    },
  ];
}

export function seedHistoriesByArea(): Record<Area, ChatMessage[]> {
  const all = seedHistory();
  return {
    soldi: all.filter((m) => m.area === "soldi"),
    collaboratori: all.filter((m) => m.area === "collaboratori"),
    riunioni: all.filter((m) => m.area === "riunioni"),
    progetti: all.filter((m) => m.area === "progetti"),
  };
}
