"use client";

import React from "react";

export interface AgentMarkProps {
  agentId?: string;
  color?: string;
  person?: boolean;
  running?: boolean;
  className?: string;
}

const DEFAULT_PALETTE = [
  "#0190FE", // blue
  "#A855F7", // purple
  "#EC4899", // pink
  "#10B981", // emerald
  "#F59E0B", // amber
  "#06B6D4", // cyan
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveAgentColor(agentId?: string, explicitColor?: string): string {
  if (explicitColor) return explicitColor;
  if (!agentId) return DEFAULT_PALETTE[0];
  const lower = agentId.toLowerCase();
  if (lower.includes("checkout")) return "#A855F7";
  if (lower.includes("copy")) return "#EC4899";
  if (lower.includes("builder") || lower.includes("main")) return "#0190FE";
  const idx = hashString(agentId) % DEFAULT_PALETTE.length;
  return DEFAULT_PALETTE[idx];
}

/**
 * Deterministic 4x4 pixel grid mark generated from `agentId`.
 * A person renders a full 4x4 grid in `currentColor`.
 */
export const AgentMark: React.FC<AgentMarkProps> = ({
  agentId = "agent",
  color,
  person = false,
  running = false,
  className = "",
}) => {
  const fill = person ? "currentColor" : resolveAgentColor(agentId, color);
  const seed = hashString(agentId);

  // 4x4 symmetric pixel pattern (left 2 columns mirrored to right 2 columns)
  const cells: Array<{ x: number; y: number; delay: number }> = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const bitIndex = row * 2 + col;
      const active = person || ((seed >> bitIndex) & 1) === 1 || ((seed >> (bitIndex + 8)) & 1) === 1;
      if (active) {
        const delayL = ((row * 3 + col * 5 + (seed % 7)) % 6) * 0.14;
        const delayR = ((row * 3 + (3 - col) * 5 + (seed % 7)) % 6) * 0.14;
        cells.push({ x: col * 3 + 2, y: row * 3 + 2, delay: delayL });
        cells.push({ x: (3 - col) * 3 + 2, y: row * 3 + 2, delay: delayR });
      }
    }
  }

  // Ensure at least 4 pixels are lit so the mark is never empty
  if (cells.length < 4) {
    cells.push(
      { x: 5, y: 5, delay: 0 },
      { x: 8, y: 5, delay: 0.2 },
      { x: 5, y: 8, delay: 0.4 },
      { x: 8, y: 8, delay: 0.1 }
    );
  }

  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`aal-mark ${running ? "aal-mark--running" : ""} ${className}`.trim()}
      style={{ color: fill }}
    >
      {cells.map((cell, i) => (
        <rect
          key={`${cell.x}-${cell.y}-${i}`}
          x={cell.x}
          y={cell.y}
          width={2.5}
          height={2.5}
          rx={0.5}
          fill="currentColor"
          className="aal-mark-pixel"
          style={running ? { animationDelay: `${cell.delay.toFixed(2)}s` } : undefined}
        />
      ))}
    </svg>
  );
};
