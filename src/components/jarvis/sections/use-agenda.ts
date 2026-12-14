"use client";

import { useEffect, useState } from "react";
import { useViewModel, postOp } from "@/components/jarvis/chat/gestionale-client";
import { fmtDateHuman, fmtMinutes } from "@/lib/jarvis/chat/time";
import type { Agenda, GestionaleOp, MeetingListItem, MoveSlot } from "@/lib/jarvis/chat/types";

/*
  La giornata dell'ufficio letta dal gestionale, lo stesso della chat:
  stanze, prenotazioni di oggi e riunioni da oggi in poi. Ciò che si prenota
  o si sposta in chat compare qui, e viceversa.
*/
export function useAgenda() {
  const { state, reload } = useViewModel<Agenda>("/api/gestionale?kind=agenda");
  const agenda = state.status === "ok" ? state.data : null;
  /** Esegue un'azione sul gestionale e poi rilegge la giornata. */
  const act = async (op: GestionaleOp) => {
    const res = await postOp(op);
    reload();
    return res;
  };
  return { agenda, status: state.status, reload, act };
}

const minutesNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Minuti dalla mezzanotte, aggiornati ogni minuto. */
export function useNowMinutes(): number {
  const [now, setNow] = useState(minutesNow);
  useEffect(() => {
    const id = window.setInterval(() => setNow(minutesNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export type TodayState = "in-corso" | "prossima" | "confermata" | "conclusa" | "in-attesa" | "da-spostare";

/**
  Stato di ogni riunione di oggi rispetto all'ora attuale: quelle da spostare
  o in attesa restano tali, poi in corso, conclusa, e la prima che deve
  ancora cominciare è «prossima».
*/
export function todayStates(meetings: MeetingListItem[], now: number): Map<string, TodayState> {
  const out = new Map<string, TodayState>();
  let nextTaken = false;
  for (const m of [...meetings].sort((a, b) => a.start - b.start)) {
    if (m.state === "da-spostare" || m.state === "in-attesa") out.set(m.id, m.state);
    else if (now >= m.start && now < m.end) out.set(m.id, "in-corso");
    else if (m.end <= now) out.set(m.id, "conclusa");
    else if (!nextTaken) {
      out.set(m.id, "prossima");
      nextTaken = true;
    } else out.set(m.id, "confermata");
  }
  return out;
}

/** "Oggi 17:30, Zoom B" o "giovedì 10 dicembre 11:00, Sala rossa, R3". */
export function slotLabel(slot: MoveSlot): string {
  const day = fmtDateHuman(slot.date);
  return `${day[0].toUpperCase()}${day.slice(1)} ${fmtMinutes(slot.start)}, ${slot.place}`;
}

/** Persone della riunione, per le righe «con …». */
export const withWhom = (m: MeetingListItem) => m.attendees.join(", ");
