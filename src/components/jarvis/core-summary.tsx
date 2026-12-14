"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Wallet } from "lucide-react";
import { DEADLINES, financeFrameForTags, PERIMETER_TAGS } from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { liveApi } from "@/lib/jarvis/gateways/live-api";

/*
  Cuore della mappa a riposo: le due cose che Luca vuole sapere appena
  apre, il margine libero reale e quante scadenze stanno per arrivare.
  Ognuna apre la sua finestra. I dati sono quelli del mockup (SRS §6.5).
*/
const WEEK = 7;
const TOTAL = financeFrameForTags(PERIMETER_TAGS.map((t) => t.id));

export function CoreSummary({ onNavigate }: { onNavigate: (id: string) => void }) {
  const due = DEADLINES.filter((d) => d.daysLeft <= WEEK);
  const critical = due.filter((d) => d.level === "critica").length;

  const [margine, setMargine] = useState(TOTAL.margineLibero);
  const [dueCount, setDueCount] = useState(due.length);
  const [criticalCount, setCriticalCount] = useState(critical);

  useEffect(() => {
    let active = true;
    void liveApi.getRegia().then((regia) => {
      if (!active || !regia) return;
      const liqCents = regia.consolidated?.total_real_liquidity_cents;
      if (typeof liqCents === "number") {
        setMargine(Math.round(liqCents / 100));
      }
      if (Array.isArray(regia.urgent_f24)) {
        const urgent = regia.urgent_f24.length;
        const scaduti = regia.urgent_f24.filter((f) => f.stato === "SCADUTO").length;
        if (urgent > 0) {
          setDueCount(urgent);
          setCriticalCount(scaduti);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const base =
    "neu-raised flex min-w-[8.5rem] flex-col items-start gap-0.5 rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] px-3.5 py-2.5 text-left outline-none transition-colors hover:border-[var(--jv-cobalt)]/50 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70";

  return (
    <div className="pointer-events-auto flex items-stretch gap-3" role="group" aria-label="Sintesi">
      <button type="button" onClick={() => onNavigate("liquidita")} className={base}>
        <span className="jv-label flex items-center gap-1.5">
          <Wallet className="h-3 w-3" aria-hidden />
          Margine libero reale
        </span>
        <span className="font-display jv-num text-[clamp(1.1rem,2vw,1.6rem)] font-bold leading-tight text-[var(--jv-ink)]">
          {fmtEUR(margine)}
        </span>
        <span className="text-[11px] text-[var(--jv-text-faint)]">nei prossimi 30 giorni</span>
      </button>
      <button type="button" onClick={() => onNavigate("fisco")} className={base}>
        <span className="jv-label flex items-center gap-1.5">
          <CalendarClock className="h-3 w-3" aria-hidden />
          Scadenze della settimana
        </span>
        <span className="font-display jv-num text-[clamp(1.1rem,2vw,1.6rem)] font-bold leading-tight text-[var(--jv-ink)]">
          {dueCount}
        </span>
        <span className="text-[11px] text-[var(--jv-text-faint)]">
          {criticalCount > 0 ? `${criticalCount} ${criticalCount === 1 ? "critica" : "critiche"}` : "nessuna critica"}
        </span>
      </button>
    </div>
  );
}
