"use client";

import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ALL_TAG_IDS, PERIMETER_TAGS, type TagId } from "@/lib/jarvis/data";

/*
  Barra della scheda HUD, su una sola riga, costruita su shadcn/ui e Radix:
  · Tabs (Radix) per le macro aree. Cliccare un'altra area apre la sua
    vista, ricliccare quella attiva torna alle 4 aree: Radix non emette
    onValueChange sul tab già attivo, quindi il toggle sta nell'onClick
    e vive in page.tsx.
  · ToggleGroup multiplo (Radix) per i perimetri LBC, Genio, P.IVA,
    Privato. La visione d'insieme è la somma dei perimetri attivi.
*/

/* ── Aree ───────────────────────────────────────────────────────────── */

/* ── Filtro perimetri ───────────────────────────────────────────────── */

export function TagFilterBar({
  active,
  onChange,
}: {
  active: TagId[];
  onChange: (tags: TagId[]) => void;
}) {
  const allOn = ALL_TAG_IDS.every((t) => active.includes(t));

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={() => onChange(ALL_TAG_IDS)}
        disabled={allOn}
        className="h-auto p-0 py-1 text-[14px] font-medium text-[var(--jv-cobalt)] underline decoration-[var(--jv-cobalt)]/40 underline-offset-4 hover:decoration-[var(--jv-cobalt)] disabled:opacity-100 data-[all=true]:font-semibold data-[all=true]:text-[var(--jv-ink)] data-[all=true]:no-underline"
        data-all={allOn}
      >
        Tutti i perimetri
      </Button>
      <ToggleGroup
        type="multiple"
        value={active}
        onValueChange={(next) => {
          /* Mai zero perimetri attivi: togliere l'ultimo ripristina l'insieme. */
          onChange(next.length === 0 ? ALL_TAG_IDS : (next as TagId[]));
        }}
        aria-label="Filtro perimetri"
        className="flex-wrap gap-1.5"
      >
        {PERIMETER_TAGS.map((tag) => (
          <Tooltip key={tag.id}>
            <TooltipTrigger asChild>
              <ToggleGroupItem
                value={tag.id}
                data-tag={tag.id}
                style={{ "--tag": tag.color } as React.CSSProperties}
                aria-label={tag.label}
                className="jv-tag group/tag h-auto flex-none gap-1.5 rounded-full px-3 py-1 text-[14px] font-normal text-[var(--jv-text-faint)] hover:text-[var(--jv-text-dim)] aria-pressed:font-semibold aria-pressed:text-[var(--jv-ink)]"
              >
                <span
                  className="h-2 w-2 rounded-full border transition-colors group-aria-[pressed=false]/tag:!bg-transparent"
                  style={{ borderColor: tag.color, background: tag.color }}
                  aria-hidden
                />
                {tag.short}
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent side="bottom">{tag.label}</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>
    </div>
  );
}

/* ── Riga unica: aree e filtro ──────────────────────────────────────── */

