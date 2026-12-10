"use client";

import { Check, Palette } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { THEMES, useTheme } from "./theme";

/* Menu per scegliere il tema: tre pastiglie di colore e il nome. */
export function ThemeMenu({ expanded = true, onOpenChange }: { expanded?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { theme, setTheme } = useTheme();
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  /* modal={false}: il menu non blocca i click fuori dalla barra, e la barra non
     perde il passaggio del mouse mentre il menu è aperto. */
  return (
    <DropdownMenu modal={false} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Tema: ${current.label}. Cambia tema`}
          className="flex h-10 w-full items-center gap-3 rounded-lg text-[12.5px] text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center">
            <Palette className="size-4" aria-hidden />
          </span>
          <span className={cn("truncate transition-opacity duration-150", expanded ? "opacity-100 delay-100" : "opacity-0")}>
            Tema: {current.label}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" className="w-64">
        <DropdownMenuLabel className="text-[11px] font-medium text-[var(--jv-text-faint)]">Tema</DropdownMenuLabel>
        {THEMES.map((t) => (
          <DropdownMenuItem key={t.id} onSelect={() => setTheme(t.id)} className="gap-3">
            <span aria-hidden className="flex shrink-0 -space-x-1">
              {t.swatch.map((c) => (
                <span key={c} className="size-4 rounded-full border border-[var(--jv-border-strong)]" style={{ background: c }} />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium">{t.label}</span>
              <span className="block text-[11px] text-[var(--jv-text-faint)]">{t.hint}</span>
            </span>
            {t.id === theme && <Check className="size-4 shrink-0" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
