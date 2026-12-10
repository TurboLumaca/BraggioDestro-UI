"use client";

import React, { useId, useMemo } from "react";
import type { ActivityEntry } from "./AgentActivityLog";

export interface ActivityRailProps {
  entries: ActivityEntry[];
  positions: Record<string, number>;
  enteringIds: Set<string>;
  currentEntryId?: string;
  height: number;
}

interface RailSegment {
  key: string;
  d: string;
  length: number;
  toId: string;
  isNew: boolean;
}

interface RailDot {
  id: string;
  x: number;
  y: number;
  tone: "default" | "current" | "failed";
  isCurrent: boolean;
  isNew: boolean;
}

const MAIN_X = 20;
const LANE_STEP = 14;

function cubicPoint(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

function cubicLength(
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x1: number,
  y1: number
): number {
  const steps = 12;
  let len = 0;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = cubicPoint(x0, cx1, cx2, x1, t);
    const y = cubicPoint(y0, cy1, cy2, y1, t);
    len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return len;
}

function buildForkPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { d: string; length: number } {
  const dy = Math.max(1, y1 - y0);
  const stem = Math.min(10, dy * 0.25);
  const curveH = Math.min(20, Math.max(4, dy - stem));
  const yStem = y0 + stem;
  const yCurveEnd = yStem + curveH;
  const cy1 = yStem + curveH * 0.5;
  const cy2 = yStem + curveH * 0.5;

  const parts = [
    `M ${x0} ${y0}`,
    `L ${x0} ${yStem}`,
    `C ${x0} ${cy1}, ${x1} ${cy2}, ${x1} ${yCurveEnd}`,
  ];
  let length = stem + cubicLength(x0, yStem, x0, cy1, x1, cy2, x1, yCurveEnd);

  if (yCurveEnd < y1) {
    parts.push(`L ${x1} ${y1}`);
    length += y1 - yCurveEnd;
  }

  return { d: parts.join(" "), length };
}

function buildMergePath(
  x1: number,
  y1: number,
  x0: number,
  y2: number
): { d: string; length: number } {
  const dy = Math.max(1, y2 - y1);
  const stem = Math.min(10, dy * 0.25);
  const curveH = Math.min(20, Math.max(4, dy - stem));
  const yStemStart = y2 - stem;
  const yCurveStart = yStemStart - curveH;
  const cy1 = yCurveStart + curveH * 0.5;
  const cy2 = yCurveStart + curveH * 0.5;

  const parts = [`M ${x1} ${y1}`];
  let length = 0;

  if (yCurveStart > y1) {
    parts.push(`L ${x1} ${yCurveStart}`);
    length += yCurveStart - y1;
  }

  parts.push(`C ${x1} ${cy1}, ${x0} ${cy2}, ${x0} ${yStemStart}`);
  length += cubicLength(x1, yCurveStart, x1, cy1, x0, cy2, x0, yStemStart);

  parts.push(`L ${x0} ${y2}`);
  length += stem;

  return { d: parts.join(" "), length };
}

export const ActivityRail: React.FC<ActivityRailProps> = ({
  entries,
  positions,
  enteringIds,
  currentEntryId,
  height,
}) => {
  const sparkGradId = useId();

  const { segments, dots } = useMemo(() => {
    const segs: RailSegment[] = [];
    const dotList: RailDot[] = [];

    // Track lane assignment for threads and active open lanes
    const threadLane = new Map<string, number>();
    const occupiedLanes = new Set<number>();
    const lastEntryInThread = new Map<string, { id: string; y: number; x: number }>();
    let lastMain: { id: string; y: number } | null = null;

    const allocLane = (thread: string): number => {
      const existing = threadLane.get(thread);
      if (existing !== undefined) return existing;
      let lane = 1;
      while (occupiedLanes.has(lane)) {
        lane++;
      }
      threadLane.set(thread, lane);
      occupiedLanes.add(lane);
      return lane;
    };

    for (const entry of entries) {
      const y = positions[entry.id];
      if (y === undefined) continue;

      const isNew = enteringIds.has(entry.id);
      const isCurrent = entry.id === currentEntryId;
      const tone: RailDot["tone"] =
        entry.status === "failed"
          ? "failed"
          : isCurrent
          ? "current"
          : "default";

      if (!entry.thread) {
        // Main lane entry
        const x = MAIN_X;
        if (lastMain) {
          const d = `M ${MAIN_X} ${lastMain.y} L ${MAIN_X} ${y}`;
          segs.push({
            key: `main-${lastMain.id}-${entry.id}`,
            d,
            length: Math.max(1, Math.abs(y - lastMain.y)),
            toId: entry.id,
            isNew,
          });
        }

        // Merge any lanes listed in entry.merges
        if (entry.merges && entry.merges.length > 0) {
          for (const threadId of entry.merges) {
            const openTail = lastEntryInThread.get(threadId);
            if (openTail) {
              const { d, length } = buildMergePath(openTail.x, openTail.y, x, y);
              segs.push({
                key: `merge-${threadId}-${openTail.id}-${entry.id}`,
                d,
                length,
                toId: entry.id,
                isNew,
              });
              lastEntryInThread.delete(threadId);
            }
            const laneIdx = threadLane.get(threadId);
            if (laneIdx !== undefined) {
              occupiedLanes.delete(laneIdx);
              threadLane.delete(threadId);
            }
          }
        }

        dotList.push({
          id: entry.id,
          x,
          y,
          tone,
          isCurrent,
          isNew,
        });
        lastMain = { id: entry.id, y };
      } else {
        // Sub-agent lane entry
        const laneIdx = allocLane(entry.thread);
        const x = MAIN_X + laneIdx * LANE_STEP;
        const prevInLane = lastEntryInThread.get(entry.thread);

        if (prevInLane) {
          const d = `M ${x} ${prevInLane.y} L ${x} ${y}`;
          segs.push({
            key: `lane-${entry.thread}-${prevInLane.id}-${entry.id}`,
            d,
            length: Math.max(1, Math.abs(y - prevInLane.y)),
            toId: entry.id,
            isNew,
          });
        } else if (lastMain) {
          // Fork from the last main entry before this lane's first entry
          const { d, length } = buildForkPath(MAIN_X, lastMain.y, x, y);
          segs.push({
            key: `fork-${entry.thread}-${lastMain.id}-${entry.id}`,
            d,
            length,
            toId: entry.id,
            isNew,
          });
        }

        dotList.push({
          id: entry.id,
          x,
          y,
          tone,
          isCurrent,
          isNew,
        });
        lastEntryInThread.set(entry.thread, { id: entry.id, y, x });
      }
    }

    return { segments: segs, dots: dotList };
  }, [entries, positions, enteringIds, currentEntryId]);

  if (height <= 0 || dots.length === 0) {
    return null;
  }

  return (
    <svg
      className="aal-rail-svg"
      aria-hidden="true"
      height={height}
    >
      <defs>
        <linearGradient id={sparkGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="var(--aal-spark)" stopOpacity="0" />
          <stop offset="65%" stopColor="var(--aal-spark)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
        </linearGradient>
      </defs>

      {segments.map((seg) => {
        const sparkLen = Math.min(18, Math.max(8, seg.length * 0.35));
        return (
          <React.Fragment key={seg.key}>
            <path
              d={seg.d}
              className={`aal-rail-path ${seg.isNew ? "aal-rail-path--animate" : ""}`}
              style={
                seg.isNew
                  ? ({
                      strokeDasharray: seg.length,
                      strokeDashoffset: seg.length,
                      "--aal-seg-len": seg.length,
                    } as React.CSSProperties)
                  : undefined
              }
            />
            {seg.isNew && (
              <path
                d={seg.d}
                className="aal-rail-spark"
                stroke={`url(#${sparkGradId})`}
                style={
                  {
                    strokeDasharray: `${sparkLen} ${seg.length + sparkLen + 10}`,
                    strokeDashoffset: seg.length,
                    "--aal-seg-len": seg.length,
                    "--aal-spark-len": sparkLen,
                  } as React.CSSProperties
                }
              />
            )}
          </React.Fragment>
        );
      })}

      {dots.map((dot) => {
        const fill =
          dot.tone === "failed"
            ? "var(--aal-dot-failed)"
            : dot.tone === "current"
            ? "var(--aal-dot-current)"
            : "var(--aal-rail)";
        const haloFill =
          dot.tone === "failed"
            ? "var(--aal-dot-failed-halo)"
            : "var(--aal-dot-current-halo)";

        return (
          <g key={dot.id}>
            {dot.isCurrent && (
              <circle
                cx={dot.x}
                cy={dot.y}
                r={7}
                fill={haloFill}
                className="aal-rail-halo aal-rail-halo--pulsing"
              />
            )}
            <circle
              cx={dot.x}
              cy={dot.y}
              r={4}
              fill={fill}
              className={`aal-rail-dot ${dot.isNew ? "aal-rail-dot--entering" : ""}`}
            />
          </g>
        );
      })}
    </svg>
  );
};
