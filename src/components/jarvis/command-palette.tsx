"use client";

import { Compass, Film, Receipt, UserRound, Zap, type LucideIcon } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { COMMANDS, type CommandEntry } from "@/lib/jarvis/data";
import { useToast } from "@/hooks/use-toast";

/*
  Ricerca globale (Ctrl+K / Cmd+K), costruita su cmdk tramite i componenti
  shadcn/ui: azioni, navigazione, contatti, fatture SDI, metadati e
  trascrizioni dell'archivio video in un solo elenco filtrabile.
  Il filtro di cmdk lavora su `value` e `keywords`: il valore è unico
  (gruppo + voce), la descrizione e le parole chiave aiutano la ricerca
  senza finire nel testo che l'utente legge.
*/

const GROUPS: Array<{ name: string; icon: LucideIcon }> = [
  { name: "Azioni rapide", icon: Zap },
  { name: "Navigazione", icon: Compass },
  { name: "Contatti", icon: UserRound },
  { name: "Fatture SDI", icon: Receipt },
  { name: "Archivio video", icon: Film },
];

/* cmdk di default confronta in modo fuzzy e fa uscire risultati lontani
   ("fisica" trovava "Ufficio e collaboratori"). Qui ogni parola cercata deve
   comparire come testo nella voce o nelle sue parole chiave, senza badare a
   maiuscole e accenti. Il valore restituito ordina anche le corrispondenze:
   inizio di parola prima, poi il resto. */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function matchEntries(value: string, search: string, keywords?: string[]) {
  const hay = fold(`${value} ${(keywords ?? []).join(" ")}`);
  const words = fold(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  if (!words.every((w) => hay.includes(w))) return 0;
  return words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(hay)) ? 1 : 0.5;
}

/* Le voci di navigazione pilotano la scena orbitale (tuffo nel settore). */
const NAV_TARGETS: Record<string, string> = {
  "Vai a Soldi": "soldi",
  "Vai a Ufficio e collaboratori": "ufficio",
  "Vai a Riunioni": "riunioni",
  "Vai a Progetti": "progetti",
};

export function CommandPalette({
  open,
  onOpenChange,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onNavigate?: (id: string) => void;
}) {
  const { toast } = useToast();

  const run = (entry: CommandEntry) => {
    const target = NAV_TARGETS[entry.label];
    onOpenChange(false);
    if (target) {
      onNavigate?.(target);
      return;
    }
    toast({
      title: `Mockup: "${entry.label}"`,
      description: `Nel mockup l'azione è simulata (${entry.hint}). Sarà collegata negli sprint successivi.`,
    });
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      filter={matchEntries}
      title="Ricerca globale JARVIS"
      description="Cerca tra azioni, contatti, fatture e archivio video"
      className="top-[12%] max-w-[640px] translate-y-0 border-[var(--jv-border)] bg-[var(--popover)] shadow-[0_30px_80px_-30px_rgba(11,59,140,0.45)]"
    >
      <CommandInput placeholder="Cerca fatture, contatti, postazioni, video e trascrizioni" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nessun risultato. Prova con un nome, un importo o un periodo.</CommandEmpty>
        {GROUPS.map(({ name, icon: Icon }, i) => {
          const entries = COMMANDS.filter((c) => c.group === name);
          if (entries.length === 0) return null;
          return (
            <div key={name}>
              {i > 0 && <CommandSeparator />}
              <CommandGroup heading={name}>
                {entries.map((c) => (
                  <CommandItem
                    key={c.label}
                    value={`${name} ${c.label}`}
                    keywords={[c.hint, ...(c.keywords?.split(" ") ?? [])]}
                    onSelect={() => run(c)}
                    className="gap-3 py-2 text-[13px]"
                  >
                    <Icon className="!h-4 !w-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium text-[var(--jv-ink)]">{c.label}</span>
                      <span className="jv-label truncate">{c.hint}</span>
                    </div>
                    {name === "Navigazione" && <CommandShortcut>Apri</CommandShortcut>}
                  </CommandItem>
                ))}
              </CommandGroup>
            </div>
          );
        })}
      </CommandList>
      <div className="flex items-center gap-4 border-t border-[var(--jv-border)] px-4 py-2 text-[11.5px] text-[var(--jv-text-faint)]">
        <span className="flex items-center gap-1.5">
          <kbd className="jv-num rounded bg-[var(--jv-slate)] px-1.5 py-0.5 text-[10px] text-[var(--jv-text-dim)]">↑↓</kbd>
          per scegliere
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="jv-num rounded bg-[var(--jv-slate)] px-1.5 py-0.5 text-[10px] text-[var(--jv-text-dim)]">↵</kbd>
          per aprire
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="jv-num rounded bg-[var(--jv-slate)] px-1.5 py-0.5 text-[10px] text-[var(--jv-text-dim)]">esc</kbd>
          per chiudere
        </span>
      </div>
    </CommandDialog>
  );
}
