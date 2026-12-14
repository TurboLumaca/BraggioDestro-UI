"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Columns2, Search, Wallet } from "lucide-react";
import { DEADLINES, financeFrameForTags, PERIMETER_TAGS } from "@/lib/jarvis/data";
import { fmtEUR } from "@/lib/jarvis/format";
import { liveApi } from "@/lib/jarvis/gateways/live-api";

/*
  Cuore Command Center della mappa (Design 3C):
  due KPI decisionali immediati (margine libero reale + scadenze settimana),
  barra comando cliccabile Ctrl+K e quick-jump operativi (incluso affiancamento
  diretto Soldi + Fisco).
*/
const WEEK = 7;
const TOTAL = financeFrameForTags(PERIMETER_TAGS.map((t) => t.id));

export interface CoreSummaryProps {
  onNavigate: (id: string) => void;
  onOpenPalette?: () => void;
  onQuickPair?: (ids: string[]) => void;
}

export function CoreSummary({ onNavigate, onOpenPalette, onQuickPair }: CoreSummaryProps) {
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

  const kpiCls =
    "neu-inset flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-xl bg-[var(--jv-inset)] px-3.5 py-2.5 text-left outline-none transition-colors hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70";

  return (
    <div
      className="neu-raised pointer-events-auto flex w-[min(90vw,490px)] flex-col gap-2.5 rounded-2xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-3.5"
      role="group"
      aria-label="Command Center Braggio Destro"
    >
      <div className="flex items-stretch gap-2.5">
        <button type="button" onClick={() => onNavigate("liquidita")} className={kpiCls}>
          <span className="jv-label flex items-center gap-1.5">
            <Wallet className="h-3 w-3 shrink-0" aria-hidden />
            Margine libero reale
          </span>
          <span className="font-display jv-num text-[clamp(1.05rem,1.8vw,1.45rem)] font-bold leading-tight text-[var(--jv-ink)]">
            {fmtEUR(margine)}
          </span>
          <span className="text-[11px] text-[var(--jv-text-faint)]">nei prossimi 30 giorni</span>
        </button>

        <button type="button" onClick={() => onNavigate("fisco")} className={kpiCls}>
          <span className="jv-label flex items-center gap-1.5">
            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden />
            Scadenze settimana
          </span>
          <span className="font-display jv-num text-[clamp(1.05rem,1.8vw,1.45rem)] font-bold leading-tight text-[var(--jv-amber-ink)]">
            {dueCount}
          </span>
          <span className="text-[11px] text-[var(--jv-text-faint)]">
            {criticalCount > 0 ? `${criticalCount} ${criticalCount === 1 ? "critica" : "critiche"}` : "nessuna critica"}
          </span>
        </button>
      </div>

      {onOpenPalette && (
        <button
          type="button"
          onClick={onOpenPalette}
          className="neu-inset flex h-10 w-full items-center justify-between gap-2 rounded-xl bg-[var(--jv-inset)] px-3 text-[12.5px] text-[var(--jv-text-faint)] outline-none transition-colors hover:text-[var(--jv-ink)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
            <span className="truncate">Cerca o salta a una vista (F24, Nota spese, Video)…</span>
          </span>
          <kbd className="neu-raised jv-num shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--jv-text-dim)]">
            Ctrl+K
          </kbd>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {onQuickPair && (
          <button
            type="button"
            onClick={() => onQuickPair(["soldi", "fisco"])}
            className="neu-raised inline-flex items-center gap-1.5 rounded-full bg-[var(--jv-surface)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--jv-cobalt)] outline-none transition-colors hover:text-[var(--jv-cobalt-bright)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
          >
            <Columns2 className="h-3 w-3 shrink-0" aria-hidden />
            Affianca Soldi + Fisco
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate("rimborsi")}
          className="neu-raised rounded-full bg-[var(--jv-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
        >
          Nota spese (486,30 €)
        </button>
        <button
          type="button"
          onClick={() => onNavigate("riunioni")}
          className="neu-raised rounded-full bg-[var(--jv-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
        >
          Riunioni oggi
        </button>
      </div>
    </div>
  );
}
