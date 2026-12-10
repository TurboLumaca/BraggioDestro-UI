"use client";

import { useState } from "react";
import { AgentActivityLogDemo } from "@/components/agent-activity-log/demo";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";

export default function ActivityLogPage() {
  const [loading, setLoading] = useState(true);

  return (
    <div className="dark min-h-screen bg-[#111113] text-white">
      <AgentActivityLogDemo />

      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-3 px-4 pb-16">
        <div className="flex items-center justify-between text-xs text-white/50">
          <span>ComposerLoader preview</span>
          <button
            type="button"
            onClick={() => setLoading((v) => !v)}
            className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/85 hover:bg-white/10"
          >
            {loading ? "Pause glow" : "Activate glow"}
          </button>
        </div>

        <ComposerLoader active={loading} className="w-full">
          <div className="flex h-[52px] items-center justify-between rounded-full border border-white/10 bg-transparent px-4 text-sm text-white/80">
            <span className="truncate text-white/50">
              {loading ? "Agent is working on pricing-v2…" : "Ask a follow-up…"}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90">
              {loading ? "Working" : "Send"}
            </span>
          </div>
        </ComposerLoader>
      </div>
    </div>
  );
}
