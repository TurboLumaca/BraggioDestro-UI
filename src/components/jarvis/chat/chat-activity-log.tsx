"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AgentActivityLog,
  type ActivityAgent,
  type ActivityEntry,
} from "@/components/agent-activity-log/AgentActivityLog";
import { useTheme } from "./theme";

const AGENTS: ActivityAgent[] = [
  { id: "jarvis", name: "Jarvis", color: "#0190FE" },
  { id: "postazioni", name: "Agente Postazioni", color: "#A855F7" },
  { id: "riunioni", name: "Agente Riunioni", color: "#EC4899" },
];

function atTime(hour: number, minute: number): Date {
  return new Date(2026, 11, 10, hour, minute, 0, 0);
}

const ENTRIES: ActivityEntry[] = [
  {
    id: "aa-1",
    kind: "read",
    agent: "jarvis",
    group: "Analisi",
    action: "verificato le fatture SDI in",
    chip: { label: "Studio Russo · FT-2026-119" },
    at: atTime(9, 12),
  },
  {
    id: "aa-2",
    kind: "read",
    agent: "jarvis",
    group: "Analisi",
    action: "controllato scadenze e costi fissi in",
    chip: { label: "Fisco: F24 · Maggio" },
    at: atTime(9, 13),
  },
  {
    id: "aa-3",
    kind: "message",
    agent: "jarvis",
    group: "Analisi",
    action: "affidato postazioni e riunioni ai due agenti di reparto",
    at: atTime(9, 14),
  },
  {
    id: "aa-4",
    kind: "tool",
    agent: "postazioni",
    group: "Coordinamento",
    thread: "postazioni",
    action: "verificato la disponibilità in",
    chip: { label: "Mappa: Sala blu · B2" },
    at: atTime(9, 15),
  },
  {
    id: "aa-5",
    kind: "edit",
    agent: "riunioni",
    group: "Coordinamento",
    thread: "riunioni",
    action: "aperto il verbale di",
    chip: { label: "Allineamento commerciale" },
    at: atTime(9, 15),
  },
  {
    id: "aa-6",
    kind: "edit",
    agent: "jarvis",
    group: "Coordinamento",
    action: "aggiornato il prospetto liquidità in",
    chip: { label: "Flussi_Q2.xlsx" },
    after: "+14.200 €",
    at: atTime(9, 17),
  },
  {
    id: "aa-7",
    kind: "edit",
    agent: "postazioni",
    group: "Coordinamento",
    thread: "postazioni",
    action: "riservato la postazione in",
    chip: { label: "Sala blu · B2 (09:30–13:00)" },
    at: atTime(9, 18),
  },
  {
    id: "aa-8",
    kind: "message",
    agent: "riunioni",
    group: "Coordinamento",
    thread: "riunioni",
    action: "lasciato una nota.",
    quote:
      "Verificare il margine con @antonio prima di chiudere il preventivo.",
    at: atTime(9, 19),
  },
  {
    id: "aa-9",
    kind: "tool",
    agent: "jarvis",
    group: "Coordinamento",
    merges: ["postazioni", "riunioni"],
    action: "riallineato agenda e postazioni in",
    chip: { label: "Gestionale: Piano giornata" },
    at: atTime(9, 20),
  },
  {
    id: "aa-10",
    kind: "test",
    agent: "jarvis",
    group: "Controllo",
    action: "eseguito il controllo quadratura.",
    badge: { label: "2 voci da verificare", tone: "danger" },
    at: atTime(9, 21),
  },
  {
    id: "aa-11",
    kind: "edit",
    agent: "jarvis",
    group: "Controllo",
    action: "riconciliato i rimborsi spese in",
    chip: { label: "Nota spese #42" },
    after: "+480 €",
    at: atTime(9, 22),
  },
  {
    id: "aa-12",
    kind: "test",
    agent: "jarvis",
    group: "Controllo",
    action: "rieseguito il controllo quadratura.",
    badge: { label: "Tutto quadrato", tone: "success" },
    at: atTime(9, 23),
  },
  {
    id: "aa-13",
    kind: "ask",
    agent: "jarvis",
    group: "Conferma",
    action: "pronto per inviare il riepilogo a",
    chip: { label: "Amministrazione · Luca" },
    quote:
      "Tutti i conti quadrano e le postazioni sono confermate. Invio il riepilogo operativo?",
    at: atTime(9, 24),
  },
  {
    id: "aa-14",
    kind: "done",
    group: "Conferma",
    action: "Inviato",
    chip: { label: "Chiusura mensile" },
    after: "all'archivio operativo.",
    at: atTime(9, 25),
  },
];

export function ChatActivityLog() {
  const { theme } = useTheme();
  const isDark = theme === "mustang-dark" || theme === "luce";
  const [entries, setEntries] = useState<ActivityEntry[]>(() =>
    ENTRIES.slice(0, 4)
  );
  const userAnswerRef = useRef<"approved" | "denied" | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers: number[] = [];
    const schedule = (sec: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, sec * 1000));
    };

    const appendRunning = (index: number) => {
      const base = ENTRIES[index];
      const { badge: _b, ...rest } = base;
      setEntries((prev) => [...prev, { ...rest, status: "running" }]);
    };

    const finishEntry = (
      index: number,
      status: "done" | "failed" = "done"
    ) => {
      const full = ENTRIES[index];
      setEntries((prev) =>
        prev.map((item) =>
          item.id === full.id ? { ...full, status } : item
        )
      );
    };

    schedule(0.6, () => appendRunning(4));
    schedule(1.2, () => finishEntry(4, "done"));
    schedule(1.8, () => appendRunning(5));
    schedule(2.4, () => finishEntry(5, "done"));
    schedule(3.0, () => appendRunning(6));
    schedule(3.6, () => finishEntry(6, "done"));
    schedule(4.2, () =>
      setEntries((prev) => [...prev, { ...ENTRIES[7], status: "done" }])
    );
    schedule(4.8, () =>
      setEntries((prev) => [...prev, { ...ENTRIES[8], status: "done" }])
    );
    schedule(5.4, () => appendRunning(9));
    schedule(6.0, () => finishEntry(9, "failed"));
    schedule(6.6, () => appendRunning(10));
    schedule(7.2, () => finishEntry(10, "done"));
    schedule(7.8, () => appendRunning(11));
    schedule(8.4, () => finishEntry(11, "done"));
    schedule(9.0, () =>
      setEntries((prev) => [...prev, { ...ENTRIES[12], status: "done" }])
    );
    schedule(11.8, () => {
      if (userAnswerRef.current === null) {
        userAnswerRef.current = "approved";
        setEntries((prev) =>
          prev.map((item) =>
            item.id === "aa-13" ? { ...item, answer: "approved" } : item
          )
        );
      }
    });
    schedule(12.5, () => {
      if (userAnswerRef.current !== "denied") {
        setEntries((prev) => [...prev, { ...ENTRIES[13], status: "done" }]);
      }
    });

    timersRef.current = timers;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  const handleAnswer = useCallback(
    (entry: ActivityEntry, answer: "approved" | "denied") => {
      userAnswerRef.current = answer;
      setEntries((prev) =>
        prev.map((item) => (item.id === entry.id ? { ...item, answer } : item))
      );
    },
    []
  );

  return (
    <div className={isDark ? "dark" : ""} data-theme={isDark ? "dark" : "light"}>
      <AgentActivityLog
        title="Activity"
        task="Chiusura mensile e coordinamento team"
        agents={AGENTS}
        entries={entries}
        onAnswer={handleAnswer}
      />
    </div>
  );
}
