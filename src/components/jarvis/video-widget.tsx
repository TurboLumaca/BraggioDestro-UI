"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Progress } from "@/components/ui/progress";
import { VIDEO_PIPELINE, type VideoJob } from "@/lib/jarvis/data";
import { fmtNum, fmtPct } from "@/lib/jarvis/format";

/* Le barre Radix partono da zero e crescono al valore dopo un ritardo. */
function useGrowIn(value: number, delayMs: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return v;
}

const TRACK = "h-1.5 bg-[color-mix(in_oklab,var(--jv-steel)_30%,transparent)]";

/* color = riempimento delle barre, ink = testo (più scuro, per il contrasto). Variabili del tema, niente esadecimali. */
const STAGE_META: Record<VideoJob["stage"], { label: string; color: string; ink: string }> = {
  trascrizione: { label: "Trascrizione locale", color: "var(--jv-amber)", ink: "var(--jv-amber-ink)" },
  catalogazione: { label: "Catalogazione AI", color: "var(--jv-cobalt-bright)", ink: "var(--jv-cobalt)" },
  coda: { label: "In coda", color: "var(--jv-steel)", ink: "var(--jv-text-dim)" },
  pronto: { label: "Pronto", color: "var(--jv-cobalt)", ink: "var(--jv-cobalt)" },
};

function StorageBar({ used, total }: { used: number; total: number }) {
  const pct = Math.round((used / total) * 100);
  const shown = useGrowIn(pct, 500);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="jv-label">
          Registrazioni Zoom sul NAS
        </p>
        <p className="jv-num text-[14px] text-[var(--jv-ink)]">
          {used.toLocaleString("it-IT", { minimumFractionDigits: 2 })} / {total} TB
        </p>
      </div>
      <Progress
        value={shown}
        aria-label={`Archivio al ${pct}% della capacità`}
        className={`mt-2 ${TRACK}`}
        indicatorClassName="bg-gradient-to-r from-[var(--jv-cobalt-bright)] via-[var(--jv-cobalt)] to-[var(--jv-midnight)]"
      />
    </div>
  );
}

function JobRow({ job, index }: { job: VideoJob; index: number }) {
  const meta = STAGE_META[job.stage];
  const shown = useGrowIn(job.progress, 550 + index * 100);
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35 + index * 0.1, duration: 0.4 }}
      className="flex items-center gap-3 rounded-md bg-[var(--jv-inset)] px-3 py-2"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-medium text-[var(--jv-ink)]">{job.title}</p>
        <p className="jv-label mt-0.5 truncate">{job.meta}</p>
        <Progress
          value={shown}
          aria-label={`${job.title}: ${job.progress}%`}
          className="mt-1.5 h-1 bg-[color-mix(in_oklab,var(--jv-steel)_30%,transparent)]"
          indicatorStyle={{ background: meta.color }}
        />
      </div>
      <span
        className="jv-num shrink-0 text-[13px]"
        style={{ color: meta.ink }}
      >
        {job.stage === "coda" ? "—" : fmtPct(job.progress)}
      </span>
      <span
        className="shrink-0 rounded-full px-2 py-1 text-[12.5px] font-semibold"
        style={{ background: "color-mix(in oklab, " + meta.color + " 14%, transparent)", color: meta.ink }}
      >
        {meta.label}
      </span>
    </motion.li>
  );
}

export function VideoWidget() {
  const vp = VIDEO_PIPELINE;
  const catalogPct = Math.round((vp.catalogati / vp.totaleVideo) * 100);
  const catalogShown = useGrowIn(catalogPct, 650);

  return (
    <section
      aria-label="Pipeline video: archivio NAS, trascrizioni e pubblicazioni YouTube"
      className="jv-section"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[17.5px] font-semibold tracking-tight text-[var(--jv-ink)]">
          Pipeline video sul NAS
        </h2>
        <p className="jv-label">
          {fmtNum(vp.completatiOggi)} completati oggi, {vp.inElaborazione} in elaborazione, {vp.inCoda} in coda
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {/* Colonna stato archivio */}
        <div className="flex flex-col justify-between gap-4">
          <StorageBar used={vp.storageUsed} total={vp.storageTotal} />

          <div>
            <div className="flex items-baseline justify-between">
              <p className="jv-label">Catalogazione AI</p>
              <p className="jv-num text-[14px] text-[var(--jv-ink)]">
                {fmtNum(vp.catalogati)} / {fmtNum(vp.totaleVideo)} video
              </p>
            </div>
            <Progress
              value={catalogShown}
              aria-label={`Catalogati il ${catalogPct}% dei video`}
              className={`mt-2 ${TRACK}`}
              indicatorClassName="bg-[var(--jv-cobalt)]"
            />
          </div>

          {/* Coda pubblicazione YouTube (conferma manuale del Titolare — D-07) */}
          <button
            type="button"
            className="flex items-center justify-between gap-3 border-l-2 border-[var(--jv-amber)] py-1 pl-3.5 pr-1 text-left outline-none transition-colors hover:bg-[var(--jv-orange-soft)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
          >
            <span className="flex items-center gap-2.5">
                            <span>
                <span className="block text-[15px] font-semibold text-[var(--jv-amber-ink)]">
                  {vp.youtubeInAttesa} video pronti per YouTube
                </span>
                <span className="jv-label mt-0.5">Titolo, descrizione e capitoli sono pronti. Serve la tua conferma.</span>
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end leading-tight">
              <span className="jv-num text-[17.5px] font-bold text-[var(--jv-amber-ink)]">{fmtNum(vp.youtubeMese)}</span>
              <span className="jv-label">pubblicati nel mese</span>
            </span>
          </button>
        </div>

        {/* Coda elaborazione */}
        <ul className="space-y-2">
          {vp.jobs.map((job, i) => (
            <JobRow key={job.id} job={job} index={i} />
          ))}
        </ul>
      </div>
    </section>
  );
}
