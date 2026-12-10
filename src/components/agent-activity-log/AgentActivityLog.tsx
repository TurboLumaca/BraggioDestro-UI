"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ActivityRail } from "./ActivityRail";
import { AgentMark } from "./AgentMark";
import "./agentActivityLog.css";

export type EntryKind =
  | "read"
  | "edit"
  | "tool"
  | "message"
  | "test"
  | "ask"
  | "done"
  | "error";

export interface ActivityEntry {
  id: string;
  kind: EntryKind;
  agent?: string;
  action: string;
  chip?: { label: string; icon?: React.ReactNode; href?: string };
  after?: string;
  quote?: string;
  badge?: { label: string; tone: "success" | "danger" };
  status?: "running" | "done" | "failed";
  answer?: "approved" | "denied";
  at?: Date;
  group?: string;
  thread?: string;
  merges?: string[];
}

export interface ActivityAgent {
  id: string;
  name: string;
  color?: string;
  person?: boolean;
}

export interface AgentActivityLogProps {
  entries: ActivityEntry[];
  agents?: ActivityAgent[];
  title?: string;
  task?: string;
  empty?: string;
  formatTime?: (date: Date) => string;
  onAnswer?: (entry: ActivityEntry, answer: "approved" | "denied") => void;
  className?: string;
}

const KIND_LABELS: Record<EntryKind, string> = {
  read: "Read:",
  edit: "Edit:",
  tool: "Tool:",
  message: "Message:",
  test: "Test:",
  ask: "Question:",
  done: "Done:",
  error: "Error:",
};

function defaultFormatTime(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function renderQuoteWithMentions(quote: string): React.ReactNode {
  const parts = quote.split(/(@[a-zA-Z0-9_-]+)/g);
  return parts.map((part, idx) =>
    part.startsWith("@") && part.length > 1 ? (
      <span key={idx} className="aal-mention">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function groupEntries(
  entries: ActivityEntry[]
): Array<{ entry: ActivityEntry; showGroup: boolean }> {
  let lastGroup: string | undefined;
  return entries.map((entry) => {
    const showGroup = Boolean(entry.group && entry.group !== lastGroup);
    if (entry.group) {
      lastGroup = entry.group;
    }
    return { entry, showGroup };
  });
}

export const AgentActivityLog: React.FC<AgentActivityLogProps> = ({
  entries,
  agents = [],
  title = "Activity",
  task,
  empty = "Nothing happened yet",
  formatTime = defaultFormatTime,
  onAnswer,
  className = "",
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const entryRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const autoFollowRef = useRef(true);

  const [positions, setPositions] = useState<Record<string, number>>({});
  const [listHeight, setListHeight] = useState(0);
  const [maskTop, setMaskTop] = useState(false);
  const [maskBottom, setMaskBottom] = useState(false);

  // Track settled entry IDs so newly appended entries animate on their first render
  const [settledIds, setSettledIds] = useState<Set<string>>(
    () => new Set(entries.map((e) => e.id))
  );
  const prevLengthRef = useRef<number>(entries.length);

  const enteringIds = useMemo(() => {
    const next = new Set<string>();
    for (const entry of entries) {
      if (!settledIds.has(entry.id)) {
        next.add(entry.id);
      }
    }
    return next;
  }, [entries, settledIds]);

  useEffect(() => {
    if (entries.length < prevLengthRef.current) {
      prevLengthRef.current = entries.length;
      const resetTimer = window.setTimeout(() => {
        setSettledIds(new Set(entries.map((e) => e.id)));
      }, 0);
      return () => window.clearTimeout(resetTimer);
    }

    prevLengthRef.current = entries.length;
    const unsettled = entries
      .filter((e) => !settledIds.has(e.id))
      .map((e) => e.id);
    if (unsettled.length === 0) return;

    const timer = window.setTimeout(() => {
      setSettledIds((prev) => {
        const next = new Set(prev);
        for (const id of unsettled) next.add(id);
        return next;
      });
    }, 520);

    return () => window.clearTimeout(timer);
  }, [entries, settledIds]);

  const entriesWithGroup = useMemo(() => groupEntries(entries), [entries]);

  const agentMap = useMemo(() => {
    const map = new Map<string, ActivityAgent>();
    for (const agent of agents) {
      map.set(agent.id, agent);
    }
    return map;
  }, [agents]);

  const isWorking = useMemo(
    () => entries.some((entry) => entry.status === "running"),
    [entries]
  );

  const currentEntryId = useMemo(() => {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].status === "running") return entries[i].id;
    }
    return entries.length > 0 ? entries[entries.length - 1].id : undefined;
  }, [entries]);

  const updateScrollMasks = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setMaskTop(scrollTop > 2);
    setMaskBottom(scrollTop + clientHeight < scrollHeight - 2);
  }, []);

  const measurePositions = useCallback(() => {
    const listEl = listRef.current;
    if (!listEl) return;

    const nextPositions: Record<string, number> = {};
    entryRefs.current.forEach((el, id) => {
      // First text line has line-height 24px, so vertical center is offsetTop + 12
      nextPositions[id] = el.offsetTop + 12;
    });

    setPositions(nextPositions);
    setListHeight(listEl.offsetHeight);
    updateScrollMasks();
  }, [updateScrollMasks]);

  useLayoutEffect(() => {
    measurePositions();
  }, [entries, measurePositions]);

  useEffect(() => {
    const listEl = listRef.current;
    const scrollEl = scrollRef.current;
    if (!listEl || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      measurePositions();
    });
    observer.observe(listEl);
    if (scrollEl) observer.observe(scrollEl);

    return () => observer.disconnect();
  }, [measurePositions]);

  // Auto-follow new entries unless the user scrolled up
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !autoFollowRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [entries.length]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    autoFollowRef.current = distanceFromBottom <= 24;
    updateScrollMasks();
  }, [updateScrollMasks]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    // Ignore if focus is inside an interactive child like a button or link
    if (
      e.target instanceof HTMLElement &&
      e.target !== e.currentTarget &&
      (e.target.tagName === "BUTTON" || e.target.tagName === "A")
    ) {
      return;
    }

    const step = 48;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      el.scrollBy({ top: step });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      el.scrollBy({ top: -step });
    } else if (e.key === "PageDown") {
      e.preventDefault();
      el.scrollBy({ top: el.clientHeight * 0.85 });
    } else if (e.key === "PageUp") {
      e.preventDefault();
      el.scrollBy({ top: -el.clientHeight * 0.85 });
    } else if (e.key === "Home") {
      e.preventDefault();
      el.scrollTo({ top: 0 });
    } else if (e.key === "End") {
      e.preventDefault();
      el.scrollTo({ top: el.scrollHeight });
    }
  }, []);

  const setEntryRef = useCallback((id: string) => {
    return (el: HTMLLIElement | null) => {
      if (el) {
        entryRefs.current.set(id, el);
      } else {
        entryRefs.current.delete(id);
      }
    };
  }, []);

  const counterText = isWorking
    ? "Working"
    : `${entries.length} ${entries.length === 1 ? "event" : "events"}`;

  const scrollClasses = [
    "aal-scroll",
    maskTop ? "aal-scroll--mask-top" : "",
    maskBottom ? "aal-scroll--mask-bottom" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      className={`aal-card ${className}`.trim()}
      aria-label={task ? `${title}: ${task}` : title}
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <header className="aal-header">
        <div className="aal-header-left">
          <h2 className="aal-title">{title}</h2>
          {task && <span className="aal-task">{task}</span>}
        </div>
        <span
          className={`aal-counter ${isWorking ? "aal-counter--working" : ""}`}
          aria-live="polite"
        >
          {counterText}
        </span>
      </header>

      <div
        ref={scrollRef}
        className={scrollClasses}
        onScroll={handleScroll}
      >
        {entries.length === 0 ? (
          <div className="aal-empty">{empty}</div>
        ) : (
          <ul ref={listRef} className="aal-list" role="log">
            <ActivityRail
              entries={entries}
              positions={positions}
              enteringIds={enteringIds}
              currentEntryId={currentEntryId}
              height={listHeight}
            />

            {entriesWithGroup.map(({ entry, showGroup }) => {
              const agentInfo = entry.agent ? agentMap.get(entry.agent) : undefined;
              const showAgent = Boolean(entry.agent);
              const isRunning = entry.status === "running";
              const isEntering = enteringIds.has(entry.id);
              const isAsk = entry.kind === "ask";

              const entryClasses = [
                "aal-entry",
                isRunning ? "aal-entry--running" : "",
                isEntering ? "aal-entry--entering" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <React.Fragment key={entry.id}>
                  {showGroup && (
                    <li className="aal-group" role="presentation">
                      {entry.group}
                    </li>
                  )}
                  <li ref={setEntryRef(entry.id)} className={entryClasses}>
                    <div className="aal-row">
                      <div className="aal-sentence">
                        <span className="aal-sr-only">
                          {KIND_LABELS[entry.kind]}{" "}
                        </span>

                        {showAgent && (
                          <span className="aal-agent">
                            <AgentMark
                              agentId={entry.agent}
                              color={agentInfo?.color}
                              person={agentInfo?.person}
                              running={isRunning}
                            />
                            <span className="aal-agent-name">
                              {agentInfo?.name ?? entry.agent}
                            </span>
                          </span>
                        )}

                        <span className="aal-action">{entry.action}</span>

                        {entry.chip &&
                          (entry.chip.href ? (
                            <a
                              className="aal-chip"
                              href={entry.chip.href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {entry.chip.icon && (
                                <span className="aal-chip-icon">
                                  {entry.chip.icon}
                                </span>
                              )}
                              <span className="aal-chip-label">
                                {entry.chip.label}
                              </span>
                            </a>
                          ) : (
                            <span className="aal-chip">
                              {entry.chip.icon && (
                                <span className="aal-chip-icon">
                                  {entry.chip.icon}
                                </span>
                              )}
                              <span className="aal-chip-label">
                                {entry.chip.label}
                              </span>
                            </span>
                          ))}

                        {entry.after && (
                          <span className="aal-after">{entry.after}</span>
                        )}

                        {entry.badge && (
                          <span
                            className={`aal-badge aal-badge--${entry.badge.tone}`}
                          >
                            {entry.badge.tone === "danger" ? (
                              <svg
                                width={12}
                                height={12}
                                viewBox="0 0 12 12"
                                aria-hidden="true"
                              >
                                <circle
                                  cx={6}
                                  cy={6}
                                  r={5}
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={1.3}
                                />
                                <path
                                  d="M4.2 4.2l3.6 3.6M7.8 4.2L4.2 7.8"
                                  stroke="currentColor"
                                  strokeWidth={1.3}
                                  strokeLinecap="round"
                                />
                              </svg>
                            ) : (
                              <svg
                                width={12}
                                height={12}
                                viewBox="0 0 12 12"
                                aria-hidden="true"
                              >
                                <path
                                  d="M2.5 6.2l2.3 2.3 4.7-5"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={1.4}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                            <span>{entry.badge.label}</span>
                          </span>
                        )}
                      </div>

                      {entry.at && (
                        <time
                          className="aal-time"
                          dateTime={entry.at.toISOString()}
                        >
                          {formatTime(entry.at)}
                        </time>
                      )}
                    </div>

                    {entry.quote && (
                      <div className="aal-quote">
                        {renderQuoteWithMentions(entry.quote)}
                      </div>
                    )}

                    {isAsk && entry.answer && (
                      <div className="aal-answered">
                        {entry.answer === "approved"
                          ? "You approved"
                          : "You declined"}
                      </div>
                    )}

                    {isAsk && !entry.answer && onAnswer && (
                      <div className="aal-ask-actions">
                        <button
                          type="button"
                          className="aal-btn aal-btn--approve"
                          onClick={() => onAnswer(entry, "approved")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="aal-btn aal-btn--deny"
                          onClick={() => onAnswer(entry, "denied")}
                        >
                          Not now
                        </button>
                      </div>
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
