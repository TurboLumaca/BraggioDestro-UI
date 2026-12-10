"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AgentActivityLog,
  type ActivityAgent,
  type ActivityEntry,
} from "./AgentActivityLog";

const iconProps = {
  width: 14,
  height: 14,
  viewBox: "0 0 16 16",
  fill: "none",
  "aria-hidden": true as const,
};

const SlackIcon = () => (
  <svg {...iconProps}>
    <path
      d="M5.5 2.5a1.5 1.5 0 0 0-3 0v2h3v-2Zm0 4h-4a1.5 1.5 0 0 0 0 3h4v-3Zm4 0v-4a1.5 1.5 0 0 0-3 0v4h3Zm1 0h3a1.5 1.5 0 0 0 0-3h-3v3Zm0 4v3a1.5 1.5 0 0 0 3 0v-3h-3Zm-4 0h-3a1.5 1.5 0 0 0 0 3h3v-3Z"
      fill="currentColor"
      opacity="0.85"
    />
  </svg>
);

const FigmaIcon = () => (
  <svg {...iconProps}>
    <rect x="4" y="2" width="4" height="4" rx="2" stroke="currentColor" strokeWidth="1.3" />
    <rect x="8" y="2" width="4" height="4" rx="2" stroke="currentColor" strokeWidth="1.3" />
    <rect x="4" y="6" width="4" height="4" rx="2" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="10" cy="8" r="2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M4 12a2 2 0 1 0 4 0v-2H6a2 2 0 0 0-2 2Z" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

const StripeIcon = () => (
  <svg {...iconProps}>
    <rect x="2" y="3.5" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M2 6.5h12" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

const NotionIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="2" width="11" height="12" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
    <path d="M5.5 11V5l5 6V5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const FileIcon = () => (
  <svg {...iconProps}>
    <path
      d="M4 2h5.2L12.5 5.3V14H4V2Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path d="M9 2v3.5h3.5" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

const GitHubIcon = () => (
  <svg {...iconProps}>
    <circle cx="5" cy="4" r="1.5" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="5" cy="12" r="1.5" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="11.5" cy="6.5" r="1.5" stroke="currentColor" strokeWidth="1.3" />
    <path
      d="M5 5.5v5M11.5 8c0 2-2.5 2.5-6.5 2.5"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const AGENTS: ActivityAgent[] = [
  { id: "builder", name: "Builder", color: "#0190FE" },
  { id: "checkout", name: "Checkout agent", color: "#A855F7" },
  { id: "copy", name: "Copy agent", color: "#EC4899" },
];

function atTime(hour: number, minute: number): Date {
  const d = new Date(2026, 11, 10, hour, minute, 0, 0);
  return d;
}

const SCRIPT_ENTRIES: ActivityEntry[] = [
  {
    id: "e1",
    kind: "read",
    agent: "builder",
    group: "Plan",
    action: "read the brief in",
    chip: { label: "#pricing-launch", icon: <SlackIcon />, href: "https://slack.com" },
    at: atTime(9, 12),
  },
  {
    id: "e2",
    kind: "read",
    agent: "builder",
    group: "Plan",
    action: "pulled the frames from",
    chip: { label: "Pricing / Desktop", icon: <FigmaIcon />, href: "https://figma.com" },
    at: atTime(9, 13),
  },
  {
    id: "e3",
    kind: "message",
    agent: "builder",
    group: "Plan",
    action: "handed checkout and copy to two sub-agents",
    at: atTime(9, 14),
  },
  {
    id: "e4",
    kind: "tool",
    agent: "checkout",
    group: "Build",
    thread: "checkout",
    action: "set up the plans in",
    chip: { label: "Pro · Team", icon: <StripeIcon />, href: "https://stripe.com" },
    at: atTime(9, 15),
  },
  {
    id: "e5",
    kind: "edit",
    agent: "copy",
    group: "Build",
    thread: "copy",
    action: "drafted the plan copy in",
    chip: { label: "Pricing copy", icon: <NotionIcon />, href: "https://notion.so" },
    at: atTime(9, 15),
  },
  {
    id: "e6",
    kind: "edit",
    agent: "builder",
    group: "Build",
    action: "created",
    chip: { label: "PricingTable.tsx", icon: <FileIcon /> },
    after: "+184",
    at: atTime(9, 17),
  },
  {
    id: "e7",
    kind: "edit",
    agent: "checkout",
    group: "Build",
    thread: "checkout",
    action: "added Stripe checkout to",
    chip: { label: "checkout.ts", icon: <FileIcon /> },
    after: "+62 −8",
    at: atTime(9, 18),
  },
  {
    id: "e8",
    kind: "message",
    agent: "copy",
    group: "Build",
    thread: "copy",
    action: "left a note.",
    quote:
      "Kept the annual toggle – @maya asked for it last week – and put the savings right next to it.",
    at: atTime(9, 19),
  },
  {
    id: "e9",
    kind: "tool",
    agent: "builder",
    group: "Build",
    merges: ["checkout", "copy"],
    action: "merged both into",
    chip: { label: "PR #482", icon: <GitHubIcon />, href: "https://github.com" },
    at: atTime(9, 20),
  },
  {
    id: "e10",
    kind: "test",
    agent: "builder",
    group: "Test",
    action: "ran the tests.",
    badge: { label: "4 of 12 failed", tone: "danger" },
    at: atTime(9, 21),
  },
  {
    id: "e11",
    kind: "edit",
    agent: "builder",
    group: "Test",
    action: "fixed the currency format in",
    chip: { label: "format.ts", icon: <FileIcon /> },
    after: "+6 −2",
    at: atTime(9, 22),
  },
  {
    id: "e12",
    kind: "test",
    agent: "builder",
    group: "Test",
    action: "ran the tests again.",
    badge: { label: "12 of 12 passed", tone: "success" },
    at: atTime(9, 23),
  },
  {
    id: "e13",
    kind: "ask",
    agent: "builder",
    group: "Ship",
    action: "wants to deploy",
    chip: { label: "pricing-v2", icon: <GitHubIcon />, href: "https://github.com" },
    quote: "All 12 tests pass and the PR is merged. Deploy to production now?",
    at: atTime(9, 24),
  },
  {
    id: "e14",
    kind: "done",
    group: "Ship",
    action: "Deployed",
    chip: { label: "pricing-v2", icon: <GitHubIcon />, href: "https://github.com" },
    after: "to production.",
    at: atTime(9, 25),
  },
];

export const AgentActivityLogDemo: React.FC = () => {
  const [entries, setEntries] = useState<ActivityEntry[]>(() =>
    SCRIPT_ENTRIES.slice(0, 4)
  );
  const [dark, setDark] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const userAnswerRef = useRef<"approved" | "denied" | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const formatTime = useCallback((date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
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

  const replay = useCallback(() => {
    userAnswerRef.current = null;
    setEntries(SCRIPT_ENTRIES.slice(0, 4));
    setRunKey((k) => k + 1);
  }, []);

  useEffect(() => {
    clearTimers();
    userAnswerRef.current = null;

    const schedule = (sec: number, fn: () => void) => {
      const id = window.setTimeout(fn, sec * 1000);
      timersRef.current.push(id);
    };

    const appendRunning = (index: number) => {
      const base = SCRIPT_ENTRIES[index];
      const { badge: _b, ...rest } = base;
      setEntries((prev) => [...prev, { ...rest, status: "running" }]);
    };

    const finishEntry = (
      index: number,
      status: "done" | "failed" = "done"
    ) => {
      const full = SCRIPT_ENTRIES[index];
      setEntries((prev) =>
        prev.map((item) =>
          item.id === full.id ? { ...full, status } : item
        )
      );
    };

    schedule(0.7, () => appendRunning(4)); // #5 running
    schedule(1.4, () => finishEntry(4, "done"));

    schedule(2.1, () => appendRunning(5)); // #6 running
    schedule(2.8, () => finishEntry(5, "done"));

    schedule(3.5, () => appendRunning(6)); // #7 running
    schedule(4.2, () => finishEntry(6, "done"));

    schedule(4.9, () =>
      setEntries((prev) => [...prev, { ...SCRIPT_ENTRIES[7], status: "done" }])
    ); // #8 done with quote

    schedule(5.6, () =>
      setEntries((prev) => [...prev, { ...SCRIPT_ENTRIES[8], status: "done" }])
    ); // #9 merges both

    schedule(6.3, () => appendRunning(9)); // #10 running
    schedule(7.0, () => finishEntry(9, "failed")); // #10 failed

    schedule(7.7, () => appendRunning(10)); // #11 running
    schedule(8.4, () => finishEntry(10, "done"));

    schedule(9.1, () => appendRunning(11)); // #12 running
    schedule(9.8, () => finishEntry(11, "done")); // #12 green badge

    schedule(10.5, () =>
      setEntries((prev) => [...prev, { ...SCRIPT_ENTRIES[12], status: "done" }])
    ); // #13 ask

    schedule(13.3, () => {
      if (userAnswerRef.current === null) {
        userAnswerRef.current = "approved";
        setEntries((prev) =>
          prev.map((item) =>
            item.id === "e13" ? { ...item, answer: "approved" } : item
          )
        );
      }
    });

    schedule(14.0, () => {
      if (userAnswerRef.current !== "denied") {
        setEntries((prev) => [
          ...prev,
          { ...SCRIPT_ENTRIES[13], status: "done" },
        ]);
      }
    });

    schedule(16.1, () => {
      userAnswerRef.current = null;
      setEntries(SCRIPT_ENTRIES.slice(0, 4));
      setRunKey((k) => k + 1);
    });

    return clearTimers;
  }, [runKey, clearTimers]);

  return (
    <div
      className={dark ? "dark" : ""}
      data-theme={dark ? "dark" : "light"}
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        gap: "12px",
        background: dark ? "#111113" : "#f4f5f7",
        transition: "background-color 200ms ease",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 560,
          display: "flex",
          justifyContent: "flex-end",
          gap: 8,
        }}
      >
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          style={{
            height: 28,
            padding: "0 12px",
            borderRadius: 7,
            fontSize: 12,
            fontWeight: 500,
            cursor: "pointer",
            border: dark
              ? "1px solid rgba(255,255,255,0.12)"
              : "1px solid rgba(15,23,42,0.12)",
            background: dark ? "rgba(255,255,255,0.06)" : "#ffffff",
            color: dark ? "rgba(255,255,255,0.88)" : "#111827",
          }}
        >
          {dark ? "Light theme" : "Dark theme"}
        </button>
        <button
          type="button"
          onClick={replay}
          style={{
            height: 28,
            padding: "0 12px",
            borderRadius: 7,
            fontSize: 12,
            fontWeight: 500,
            cursor: "pointer",
            border: dark
              ? "1px solid rgba(255,255,255,0.12)"
              : "1px solid rgba(15,23,42,0.12)",
            background: dark ? "rgba(255,255,255,0.06)" : "#ffffff",
            color: dark ? "rgba(255,255,255,0.88)" : "#111827",
          }}
        >
          Replay
        </button>
      </div>

      <AgentActivityLog
        key={runKey}
        title="Activity"
        task="Ship the pricing page"
        agents={AGENTS}
        entries={entries}
        formatTime={formatTime}
        onAnswer={handleAnswer}
      />
    </div>
  );
};

export default AgentActivityLogDemo;
