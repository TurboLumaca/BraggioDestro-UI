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
        className="h-auto p-0 py-1 text-[12px] font-medium text-[var(--jv-cobalt)] underline decoration-[var(--jv-cobalt)]/40 underline-offset-4 hover:decoration-[var(--jv-cobalt)] disabled:opacity-100 data-[all=true]:font-semibold data-[all=true]:text-[var(--jv-ink)] data-[all=true]:no-underline"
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
        className="flex-wrap gap-x-1"
      >
        {PERIMETER_TAGS.map((tag) => (
          <Tooltip key={tag.id}>
            <TooltipTrigger asChild>
              <ToggleGroupItem
                value={tag.id}
                aria-label={tag.label}
                className="group/tag h-auto flex-none gap-1.5 rounded-md px-2 py-1 text-[12px] font-normal text-[var(--jv-text-faint)] hover:bg-transparent hover:text-[var(--jv-text-dim)] data-[state=on]:bg-transparent data-[state=on]:font-medium data-[state=on]:text-[var(--jv-ink)]"
              >
                <span
                  className="h-2 w-2 rounded-full border transition-colors group-data-[state=off]/tag:!bg-transparent"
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

