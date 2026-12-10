"use client";

import { Command, Menu, Search } from "lucide-react";

export interface TopBarProps {
  onOpenPalette: () => void;
  /** Apre la navigazione a schede su mobile. */
  onOpenMenu?: () => void;
  /** Testo della barra di ricerca. */
  placeholder?: string;
}

/*
  ── Barra superiore minimale ─────────────────────────────────────────────
  Solo la barra di ricerca globale centrata (Ctrl+K / click apre la
  command palette). Su mobile resta il pulsante menu per il drawer.
*/
export function TopBar({
  onOpenPalette,
  onOpenMenu,
  placeholder = "Cerca fatture, contatti, video, sezioni…",
}: TopBarProps) {
  return (
    <header className="z-30 flex h-[60px] shrink-0 items-center border-b border-[var(--jv-border)] bg-[var(--jv-surface)] px-3 md:px-4">
      {/* Menu di navigazione (solo mobile, se la pagina ne ha uno) */}
      {onOpenMenu && (
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Apri la navigazione"
          className="mr-2 flex items-center rounded-lg border border-[var(--jv-border)] bg-[var(--jv-inset)] p-2 text-[var(--jv-text-dim)] outline-none transition-colors hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70 md:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden />
        </button>
      )}

      {/* Ricerca globale centrata (unica voce della barra) */}
      <div className="flex min-w-0 flex-1 justify-center">
        <button
          type="button"
          onClick={onOpenPalette}
          className="neu-inset group flex h-9 w-full max-w-[520px] items-center gap-2.5 rounded-full border border-[var(--jv-border)] bg-[var(--jv-inset)] px-4 text-[13px] text-[var(--jv-text-faint)] outline-none transition-colors duration-200 hover:border-[var(--jv-cobalt)]/45 hover:bg-[color-mix(in_oklab,var(--jv-steel)_14%,transparent)] hover:text-[var(--jv-text-dim)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
          aria-label="Apri la ricerca globale"
        >
          <Search className="h-4 w-4 shrink-0 transition-colors group-hover:text-[var(--jv-cobalt)]" aria-hidden />
          <span className="truncate">{placeholder}</span>
          <kbd className="jv-num ml-auto flex shrink-0 items-center gap-0.5 rounded border border-[var(--jv-border)] bg-[var(--jv-panel-2)] px-1.5 py-0.5 text-[10px] text-[var(--jv-text-dim)]">
            <Command className="h-2.5 w-2.5" aria-hidden />K
          </kbd>
        </button>
      </div>

    </header>
  );
}
