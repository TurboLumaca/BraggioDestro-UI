"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronUp, Clock, Loader2, Play, Sparkles } from "lucide-react";
import { splitHighlightMatches } from "@/lib/highlight-text";
import { formatCompactDatePill } from "@/lib/video-grouping";
import { fmtClock } from "@/lib/jarvis/video-archive-data";
import type { VideoOverviewResponse } from "@/lib/jarvis/gateways/video-gateway";
import type { VideoSearchGroup, VideoSearchSort } from "@/lib/jarvis/video-search-grouping";
import { cn } from "@/lib/utils";

function HighlightedText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitHighlightMatches(text, query).map((part, idx) =>
        part.match ? (
          <mark
            key={idx}
            className="rounded bg-[var(--jv-amber-light)] px-1 py-px font-semibold text-[var(--jv-ink)]"
          >
            {part.text}
          </mark>
        ) : (
          <Fragment key={idx}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

export function VideoSearchOverviewCard({
  query,
  totalHits,
  totalVideos,
  overview,
  loading,
  onSynthesize,
  onOpenAt,
}: {
  query: string;
  totalHits: number;
  totalVideos: number;
  overview: VideoOverviewResponse | null;
  loading: boolean;
  onSynthesize: () => void;
  onOpenAt: (videoId: string, startSec?: number) => void;
}) {
  const videoLabel = totalVideos === 1 ? "1 video" : `${totalVideos} video`;
  const hitLabel = totalHits === 1 ? "1 passaggio" : `${totalHits} passaggi`;

  /* Stato 1 (Opzione 1): barra compatta finché l'utente non preme Invio o "Sintetizza con Braggio Destro". */
  if (!overview && !loading) {
    return (
      <div className="neu-raised flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-[var(--jv-ink)]">
              Trovati <span className="jv-num font-semibold text-[var(--jv-cobalt)]">{hitLabel}</span> in{" "}
              <span className="jv-num font-semibold">{videoLabel}</span> per{" "}
              <span className="font-semibold">«{query}»</span>
            </p>
            <p className="text-[12.5px] text-[var(--jv-text-faint)]">
              Genera una panoramica sintetica di cosa hai detto nei vari video con i minuti chiave.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSynthesize}
          className="jv-btn-primary inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-transform active:scale-[0.98]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>Sintetizza con Braggio Destro</span>
          <kbd className="rounded bg-black/10 px-1.5 py-0.5 text-[10.5px] font-medium opacity-80">Invio</kbd>
        </button>
      </div>
    );
  }

  /* Stato 2: generazione in corso. */
  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="neu-raised flex flex-col gap-2.5 rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-4"
      >
        <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--jv-cobalt)]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span>Braggio Destro sta sintetizzando i passaggi su «{query}»…</span>
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-3.5 w-[92%] animate-pulse rounded bg-[var(--jv-inset)]" />
          <div className="h-3.5 w-[78%] animate-pulse rounded bg-[var(--jv-inset)]" />
          <div className="h-3.5 w-[60%] animate-pulse rounded bg-[var(--jv-inset)]" />
        </div>
      </div>
    );
  }

  if (!overview) return null;

  /* Stato 3: Panoramica pronta (stile Google AI Overview). */
  return (
    <section
      aria-label={`Panoramica Braggio Destro su ${query}`}
      className="neu-raised flex flex-col gap-3 rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
          </span>
          <h3 className="text-[14.5px] font-semibold text-[var(--jv-ink)]">
            Panoramica Braggio Destro · «{overview.query}»
          </h3>
          <span className="rounded-full bg-[var(--jv-inset)] px-2 py-0.5 text-[11px] font-medium text-[var(--jv-text-dim)]">
            {overview.mode === "live" ? "AI Overview" : "Estratto rapido"}
          </span>
        </div>
        <span className="jv-num text-[12px] text-[var(--jv-text-faint)]">
          {overview.total_hits} passaggi · {overview.total_videos} video
        </span>
      </div>

      <p className="text-[14.5px] leading-relaxed text-[var(--jv-ink)]">{overview.summary}</p>

      {overview.key_points.length > 0 && (
        <ul className="flex flex-col gap-1.5 pl-1">
          {overview.key_points.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[13.5px] leading-snug text-[var(--jv-text-dim)]">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--jv-cobalt)]" aria-hidden />
              <span>
                <HighlightedText text={point} query={query} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {overview.citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 text-[12px] font-medium text-[var(--jv-text-faint)]">Passaggi citati:</span>
          {overview.citations.map((c, idx) => (
            <button
              key={`${c.video_id}-${c.start_sec}-${idx}`}
              type="button"
              onClick={() => onOpenAt(c.video_id, c.start_sec)}
              title={c.quote}
              className="neu-raised inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--jv-border)] bg-[var(--jv-inset)] px-2.5 py-1 text-[12.5px] text-[var(--jv-ink)] transition-colors hover:border-[var(--jv-cobalt)] hover:text-[var(--jv-cobalt)]"
            >
              <Play className="h-3 w-3 shrink-0 fill-current text-[var(--jv-cobalt)]" aria-hidden />
              <span className="jv-num shrink-0 font-semibold text-[var(--jv-cobalt)]">{c.timecode}</span>
              <span className="truncate max-w-[200px] text-[var(--jv-text-dim)]">{c.video_title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

const INITIAL_VISIBLE_HITS = 3;

function VideoSearchGroupCard({
  group,
  query,
  onOpenAt,
}: {
  group: VideoSearchGroup;
  query: string;
  onOpenAt: (videoId: string, startSec?: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { video, hits, hitCount } = group;
  const visibleHits = expanded ? hits : hits.slice(0, INITIAL_VISIBLE_HITS);
  const hiddenCount = Math.max(0, hits.length - INITIAL_VISIBLE_HITS);
  const pill = formatCompactDatePill(video.date);

  return (
    <article className="neu-raised flex flex-col gap-2.5 rounded-xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-3.5">
      {/* Intestazione video */}
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenAt(video.id, hits[0]?.startSec)}
          className="group flex min-w-0 flex-1 items-start gap-3 text-left outline-none"
        >
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-[var(--jv-inset)] leading-none"
          >
            <span className="jv-num text-[14px] font-semibold text-[var(--jv-ink)]">{pill.day}</span>
            <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--jv-text-faint)]">
              {pill.monthShort}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-[var(--jv-ink)] transition-colors group-hover:text-[var(--jv-cobalt)]">
              <HighlightedText text={video.title} query={query} />
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[var(--jv-text-faint)]">
              <span>{video.source}</span>
              <span aria-hidden>·</span>
              <span>{video.date}</span>
              <span aria-hidden>·</span>
              <span className="jv-num inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden />
                {fmtClock(video.duration)}
              </span>
            </span>
          </span>
        </button>

        <span
          className={cn(
            "jv-num shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
            hitCount > 0
              ? "bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]"
              : "bg-[var(--jv-inset)] text-[var(--jv-text-dim)]",
          )}
        >
          {hitCount > 0 ? (hitCount === 1 ? "1 menzione" : `${hitCount} menzioni`) : "Nel titolo"}
        </span>
      </div>

      {/* Minuti trovati in questo video */}
      {visibleHits.length > 0 && (
        <ul className="flex flex-col gap-1.5 border-t border-[var(--jv-border)]/60 pt-2">
          {visibleHits.map((hit, idx) => (
            <li key={`${video.id}-${hit.startSec}-${idx}`}>
              <button
                type="button"
                onClick={() => onOpenAt(video.id, hit.startSec)}
                className="group flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[var(--jv-inset)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
              >
                <span className="jv-num mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--jv-ice-soft)] px-2 py-0.5 text-[12.5px] font-semibold text-[var(--jv-cobalt)] transition-colors group-hover:bg-[var(--jv-cobalt)] group-hover:text-[var(--jv-on-accent)]">
                  <Play className="h-2.5 w-2.5 fill-current" aria-hidden />
                  {hit.timecode}
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 text-[13.5px] leading-snug text-[var(--jv-text-dim)] group-hover:text-[var(--jv-ink)]">
                  <HighlightedText text={hit.snippet} query={query} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex w-fit items-center gap-1 px-2 py-0.5 text-[12.5px] font-medium text-[var(--jv-cobalt)] hover:underline"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              Mostra meno
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              + altri {hiddenCount} {hiddenCount === 1 ? "minuto" : "minuti"} in questo video
            </>
          )}
        </button>
      )}
    </article>
  );
}

export function VideoSearchResultsList({
  groups,
  query,
  sortBy,
  onSortChange,
  onOpenAt,
}: {
  groups: VideoSearchGroup[];
  query: string;
  sortBy: VideoSearchSort;
  onSortChange: (next: VideoSearchSort) => void;
  onOpenAt: (videoId: string, startSec?: number) => void;
}) {
  if (groups.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-6 text-center text-[15px] text-[var(--jv-text-dim)]">
        Nessun video corrisponde alla ricerca «{query}».
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--jv-text-dim)]">
          {groups.length} {groups.length === 1 ? "video trovato" : "video trovati"}
        </p>
        <div
          role="group"
          aria-label="Ordina risultati"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--jv-inset)] p-0.5"
        >
          {(
            [
              { id: "relevance", label: "Più citati" },
              { id: "date", label: "Più recenti" },
            ] as const
          ).map((opt) => {
            const active = sortBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSortChange(opt.id)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-[var(--jv-cobalt)] text-[var(--jv-on-accent)]"
                    : "text-[var(--jv-text-dim)] hover:text-[var(--jv-ink)]",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {groups.map((group) => (
          <VideoSearchGroupCard key={group.video.id} group={group} query={query} onOpenAt={onOpenAt} />
        ))}
      </div>
    </div>
  );
}
