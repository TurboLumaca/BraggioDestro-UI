"use client";

import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { BookingView } from "@/components/jarvis/chat/booking-view";
import { useViewModel } from "@/components/jarvis/chat/gestionale-client";
import { NoteView } from "@/components/jarvis/chat/note-view";
import { fmtDateHuman, fmtRange } from "@/lib/jarvis/chat/time";
import type { BookingListItem, MeetingListItem } from "@/lib/jarvis/chat/types";
import { Action, Panel, Row, RowText, Status } from "./ui";

/*
  Le stesse schermate che in chat si aprono dalle bolle, raggiungibili dalla
  mappa. I dati sono quelli del gestionale: ciò che si prenota o si annota in
  chat compare anche qui. Le colonne seguono la larghezza della finestra.
*/

const Message = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg bg-[var(--jv-inset)] px-3 py-4 text-center text-[14px] text-[var(--jv-text-dim)]">{children}</p>
);

const Back = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <div>
    <Action onClick={onClick}>
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> {label}
    </Action>
  </div>
);

export function DeskBookings() {
  const { state, reload } = useViewModel<BookingListItem[]>("/api/gestionale?kind=bookings");
  const [openId, setOpenId] = useState<string | null>(null);

  if (openId)
    return (
      <div className="flex flex-col gap-3">
        <Back
          label="Tutte le prenotazioni"
          onClick={() => {
            setOpenId(null);
            reload();
          }}
        />
        <BookingView
          bubble={{ bookingId: openId }}
          onChanged={() => reload()}
          className="lg:grid-cols-1 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
        />
      </div>
    );

  return (
    <Panel title="Prenotazioni delle postazioni">
      {state.status === "loading" && <Message>Carico le prenotazioni…</Message>}
      {(state.status === "error" || state.status === "missing") && <Message>Il gestionale non risponde.</Message>}
      {state.status === "ok" && state.data.length === 0 && <Message>Nessuna prenotazione</Message>}
      {state.status === "ok" && (
        <div className="flex flex-col gap-2">
          {state.data.map((b) => (
            <Row key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <RowText title={`${b.roomName}, ${b.deskLabel}`} sub={`${fmtDateHuman(b.date)}, ${fmtRange(b.start, b.end)}, ${b.who}`} />
              {b.status === "annullata" && <Status tone="muted">Annullata</Status>}
              <Action onClick={() => setOpenId(b.id)} aria-label={`Apri la prenotazione ${b.roomName} ${b.deskLabel}, ${fmtDateHuman(b.date)}`}>
                Apri
              </Action>
            </Row>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function MeetingNotes() {
  const { state, reload } = useViewModel<MeetingListItem[]>("/api/gestionale?kind=meetings");
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <Panel title="Note delle riunioni">
      {openId ? (
        <div className="flex flex-col gap-3">
          <Back
            label="Tutte le riunioni"
            onClick={() => {
              setOpenId(null);
              reload();
            }}
          />
          <NoteView
            bubble={{ meetingId: openId, noteId: "" }}
            onChanged={() => reload()}
            className="lg:grid-cols-1 @3xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]"
          />
        </div>
      ) : (
        <>
          {state.status === "loading" && <Message>Carico le riunioni…</Message>}
          {(state.status === "error" || state.status === "missing") && <Message>Il gestionale non risponde.</Message>}
          {state.status === "ok" && (
            <div className="flex flex-col gap-2">
              {state.data.map((m) => (
                <Row key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <RowText title={m.title} sub={`${fmtDateHuman(m.date)}, ${fmtRange(m.start, m.end)}, ${m.place}`} />
                  <Status tone="muted">{m.noteCount === 1 ? "1 nota" : `${m.noteCount} note`}</Status>
                  <Action onClick={() => setOpenId(m.id)} aria-label={`Apri le note: ${m.title}, ${fmtDateHuman(m.date)}`}>
                    Apri
                  </Action>
                </Row>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
