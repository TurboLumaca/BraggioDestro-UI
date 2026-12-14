"use client";

import { useId, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { PERIMETER_TAGS, type TagId } from "@/lib/jarvis/data";
import { listItemMotion } from "@/components/jarvis/motion-primitives";
import { cn } from "@/lib/utils";

/*
  Elementi condivisi dalle schermate di sezione. Tutto è pensato per una
  finestra ridimensionabile: la larghezza che conta è quella della finestra
  (container query, classi @xl:), non quella dello schermo. Colori solo da
  variabili --jv-*, così le schermate seguono tutti e quattro i temi.
*/

export interface SectionProps {
  tags: TagId[];
  onNavigate: (id: string) => void;
}

/* ── Struttura ──────────────────────────────────────────────────────── */

export const TITLE_CLS = "font-display text-[17.5px] font-semibold tracking-tight text-[var(--jv-ink)]";

export function Page({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-6">{children}</div>;
}

export function Panel({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("jv-section flex min-w-0 flex-col", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className={TITLE_CLS}>
          {title}
        </h2>
        {aside && <div className="jv-label flex flex-wrap items-center gap-x-3 gap-y-0.5">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/* ── KPI ────────────────────────────────────────────────────────────── */

export function KpiGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 @xl:grid-cols-4", className)}>{children}</div>;
}

export function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: LucideIcon;
  tone?: "default" | "key" | "warn";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "neu-inset flex min-w-0 flex-col gap-1 rounded-lg p-3",
        tone === "key"
          ? "border border-[color-mix(in_oklab,var(--jv-cobalt)_35%,transparent)] bg-[color-mix(in_oklab,var(--jv-cobalt)_7%,var(--jv-inset))]"
          : "bg-[var(--jv-inset)]",
        className,
      )}
    >
      <p className="jv-label flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
        <span className="truncate">{label}</span>
      </p>
      <p
        className={cn(
          "jv-num text-[clamp(1.2rem,1.85vw,1.55rem)] font-semibold leading-tight",
          tone === "warn" ? "text-[var(--jv-amber-ink)]" : "text-[var(--jv-ink)]",
        )}
      >
        {value}
      </p>
      {sub && <p className="text-[13.5px] leading-snug text-[var(--jv-text-dim)]">{sub}</p>}
    </div>
  );
}

/* ── Righe ──────────────────────────────────────────────────────────── */

export const ROW_CLS = "jv-row rounded-md bg-[var(--jv-inset)] px-3 py-2.5";

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(ROW_CLS, className)}>{children}</div>;
}

/** Titolo e sottotitolo di una riga: il testo lungo va a capo, non si taglia. */
export function RowText({ title, sub, className }: { title: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <span className={cn("block min-w-0 flex-1 basis-40 leading-snug", className)}>
      <span className="block text-[14.5px] font-medium text-[var(--jv-ink)]">{title}</span>
      {sub && <span className="jv-label mt-0.5 block">{sub}</span>}
    </span>
  );
}

/** Elenco con entrata a cascata e uscita fluida quando il filtro dei perimetri toglie voci. */
export function FilteredList<T>({
  items,
  getKey,
  render,
  empty,
  className,
  from = "x",
  label,
}: {
  items: T[];
  getKey: (item: T) => string;
  render: (item: T, index: number) => ReactNode;
  empty: string;
  className?: string;
  from?: "x" | "y";
  label?: string;
}) {
  return (
    <ul aria-label={label} className={cn("relative grid grid-cols-1 gap-2", className)}>
      <AnimatePresence mode="popLayout">
        {items.map((item, i) => (
          <motion.li key={getKey(item)} {...listItemMotion(i, from)} className="min-w-0">
            {render(item, i)}
          </motion.li>
        ))}
      </AnimatePresence>
      {items.length === 0 && (
        <li className="flex items-center justify-center rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-4 text-center">
          <span className="jv-label">{empty}</span>
        </li>
      )}
    </ul>
  );
}

/* ── Etichette ──────────────────────────────────────────────────────── */

export function TagChip({ tags, className }: { tags: readonly TagId[]; className?: string }) {
  return (
    <span className={cn("flex shrink-0 flex-wrap items-center gap-x-2 gap-y-0.5", className)}>
      {tags.map((t) => {
        const tag = PERIMETER_TAGS.find((p) => p.id === t);
        if (!tag) return null;
        return (
          <span
            key={t}
            data-tag={t}
            title={tag.label}
            className="jv-label flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5"
            style={{ background: `color-mix(in oklab, ${tag.color} 16%, transparent)` }}
          >
            <span className="h-1.5 w-1.5 rounded-full ring-1 ring-[color-mix(in_oklab,var(--jv-ink)_30%,transparent)]" style={{ background: tag.color }} aria-hidden />
            {tag.short}
          </span>
        );
      })}
    </span>
  );
}

export const hasActiveTag = (itemTags: readonly TagId[], active: TagId[]) => itemTags.some((t) => active.includes(t));

export type StatusTone = "info" | "warn" | "muted" | "done" | "live";

/** Stato in parole, con icona per i casi che non devono affidarsi al solo colore. */
export function Status({ tone, children, className }: { tone: StatusTone; children: ReactNode; className?: string }) {
  const variant = tone === "info" ? "cobalt" : tone === "warn" || tone === "live" ? "amber" : "neutral";
  return (
    <Badge variant={variant} className={cn("px-2 py-0.5 text-[13px]", className)}>
      {tone === "warn" && <TriangleAlert aria-hidden />}
      {tone === "done" && <CheckCircle2 aria-hidden />}
      {tone === "live" && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current motion-safe:animate-pulse" />}
      {children}
    </Badge>
  );
}

/* ── Barre ──────────────────────────────────────────────────────────── */

const BAR_COLOR = {
  cobalt: "var(--jv-cobalt)",
  bright: "var(--jv-cobalt-bright)",
  amber: "var(--jv-amber)",
  steel: "var(--jv-steel)",
  graphite: "var(--jv-graphite)",
} as const;
export type BarTone = keyof typeof BAR_COLOR;
export const barColor = (t: BarTone) => BAR_COLOR[t];

export function Bar({
  value,
  max = 100,
  label,
  tone = "cobalt",
  className,
  delay = 0.2,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: BarTone;
  className?: string;
  delay?: number;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--jv-steel)_28%,transparent)]", className)}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ background: BAR_COLOR[tone] }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/** Barra a segmenti con legenda: la lunghezza è il dato, il colore solo un aiuto. */
export function SegmentBar({
  parts,
  format,
  label,
}: {
  parts: Array<{ id: string; label: string; value: number; tone: BarTone }>;
  format: (v: number) => string;
  label: string;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div role="img" aria-label={label} className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full">
        {parts.map((p, i) => (
          <motion.span
            key={p.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: BAR_COLOR[p.tone] }}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: p.value / total }}
            transition={{ delay: 0.15 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            title={`${p.label}: ${format(p.value)}`}
          />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1">
        {parts.map((p) => (
          <li key={p.id} className="flex items-center gap-3 text-[14px]">
            <span className="flex min-w-0 items-center gap-2 text-[var(--jv-text-dim)]">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: BAR_COLOR[p.tone] }} aria-hidden />
              <span className="truncate">{p.label}</span>
            </span>
            <span className="jv-num shrink-0 text-[var(--jv-ink)]">{format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Azioni ─────────────────────────────────────────────────────────── */

const ACTION_CLS = "h-7 gap-1.5 px-2.5 text-[14px] font-medium";

export function Action({
  children,
  primary,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { primary?: boolean }) {
  return (
    <Button
      type="button"
      size="sm"
      variant={primary ? "default" : "outline"}
      className={cn(ACTION_CLS, className)}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Conferma a video di un'azione del mockup. */
export function useNotify() {
  const { toast } = useToast();
  return (title: string, description?: string) => toast({ title, description });
}

/** Scheda che porta a un'altra sezione: card cliccabile con titolo, cifra e riga di contesto. */
export function NavCard({
  title,
  value,
  sub,
  icon: Icon,
  onClick,
  badge,
}: {
  title: string;
  value: ReactNode;
  sub: ReactNode;
  icon: LucideIcon;
  onClick: () => void;
  badge?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="neu-raised group flex h-full w-full min-w-0 flex-col items-start gap-1 rounded-lg border border-[var(--jv-border)] bg-[var(--jv-surface)] p-3 text-left outline-none transition-colors hover:border-[var(--jv-cobalt)]/50 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[14.5px] font-semibold text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {title}
        </span>
        {badge}
      </span>
      <span className="jv-num text-[18.5px] font-semibold leading-tight text-[var(--jv-ink)]">{value}</span>
      <span className="text-[13.5px] leading-snug text-[var(--jv-text-dim)]">{sub}</span>
    </button>
  );
}
