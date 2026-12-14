"use client";

import { useEffect, useState } from "react";
import { Compass, Film, Receipt, Search, UserRound, Zap, type LucideIcon } from "lucide-react";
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
import { COMMANDS, NAV_TREE, type CommandEntry } from "@/lib/jarvis/data";
import {
  searchBackendTranscripts,
  setPendingVideoTarget,
} from "@/lib/jarvis/controllers/video-controller";
import type { BackendVideoSearchHit } from "@/lib/jarvis/gateways/video-gateway";
import { useToast } from "@/hooks/use-toast";

/*
  Ricerca globale (Ctrl+K / Cmd+K):
  - Navigazione verso le aree e le sottosezioni della mappa (dall'albero NAV_TREE).
  - Ricerca nelle trascrizioni dell'archivio video, con salto al minuto esatto.
  - Azioni rapide, contatti e fatture.
*/

const GROUPS: Array<{ name: string; icon: LucideIcon }> = [
  { name: "Azioni rapide", icon: Zap },
  { name: "Navigazione", icon: Compass },
  { name: "Contatti", icon: UserRound },
  { name: "Fatture SDI", icon: Receipt },
];

/* Navigazione ricavata dall'albero della mappa: le aree e le sottosezioni
   disponibili (le voci "Coming soon" restano fuori). */
const NAV_ENTRIES = NAV_TREE.flatMap((s) => [
  { id: s.id, label: `Vai a ${s.label}`, hint: s.subs.map((x) => x.label).join(", ").toLowerCase() },
  ...s.subs.filter((x) => !x.comingSoon).map((x) => ({ id: x.id, label: `Apri ${x.label}`, hint: s.label })),
]);

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function matchEntries(value: string, search: string, keywords?: string[]) {
  const hay = fold(`${value} ${(keywords ?? []).join(" ")}`);
  const words = fold(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  if (!words.every((w) => hay.includes(w))) return 0;
  return words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(hay)) ? 1 : 0.5;
}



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
  const [search, setSearch] = useState("");
  /* Risultati legati alla ricerca che li ha prodotti: se il testo cambia,
     i vecchi spariscono senza azzerare lo stato dentro l'effetto. */
  const [fts, setFts] = useState<{ q: string; hits: BackendVideoSearchHit[] }>({ q: "", hits: [] });
  const query = search.trim();
  const ftsActive = open && query.length >= 2;
  const ftsHits = ftsActive && fts.q === query ? fts.hits : [];
  const searchingFts = ftsActive && fts.q !== query;

  useEffect(() => {
    if (!ftsActive) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void searchBackendTranscripts(query).then((hits) => {
        if (!cancelled) setFts({ q: query, hits: hits.slice(0, 6) });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ftsActive, query]);

  const run = (entry: CommandEntry) => {
    onOpenChange(false);
    if (entry.target) {
      onNavigate?.(entry.target);
      return;
    }
    toast({
      title: entry.label,
      description: entry.hint,
    });
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setSearch("");
      }}
      filter={matchEntries}
      title="Ricerca globale Braggio Destro"
      description="Cerca tra sezioni, trascrizioni dei video, contatti e fatture"
      className="top-[12%] max-w-[660px] translate-y-0 border-[var(--jv-border)] bg-[var(--popover)] shadow-[0_30px_80px_-30px_rgba(11,59,140,0.45)]"
    >
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Cerca sezioni, parole dette nei video, contatti, fatture…"
      />
      <CommandList className="max-h-[440px]">
        <CommandEmpty>
          {searchingFts ? "Ricerca nelle trascrizioni in corso…" : "Nessun risultato. Prova con una parola chiave o una sezione."}
        </CommandEmpty>

        {ftsHits.length > 0 && (
          <>
            <CommandGroup heading="Trascrizioni dei video">
              {ftsHits.map((hit, idx) => (
                <CommandItem
                  key={`${hit.video_id}-${hit.start_sec}-${idx}`}
                  value={`fts ${search} ${hit.title} ${hit.text}`}
                  keywords={[search, hit.title, hit.timecode]}
                  onSelect={() => {
                    onOpenChange(false);
                    setPendingVideoTarget({ videoId: hit.video_id, startSec: hit.start_sec });
                    onNavigate?.("archivio-video");
                  }}
                  className="gap-3 py-2 text-[13px]"
                >
                  <Film className="!h-4 !w-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium text-[var(--jv-ink)]">
                      {hit.title} <span className="jv-num ml-1 text-[11px] text-[var(--jv-cobalt)]">{hit.timecode}</span>
                    </span>
                    <span className="jv-label truncate">{hit.text}</span>
                  </div>
                  <CommandShortcut>Apri</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Navigazione">
          {NAV_ENTRIES.map((sec) => (
            <CommandItem
              key={sec.id}
              value={`Navigazione ${sec.label}`}
              keywords={[sec.hint]}
              onSelect={() => {
                onOpenChange(false);
                onNavigate?.(sec.id);
              }}
              className="gap-3 py-2 text-[13px]"
            >
              <Compass className="!h-4 !w-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-[var(--jv-ink)]">{sec.label}</span>
                <span className="jv-label truncate">{sec.hint}</span>
              </div>
              <CommandShortcut>Apri</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        {GROUPS.filter((g) => g.name !== "Navigazione").map(({ name, icon: Icon }) => {
          const entries = COMMANDS.filter((c) => c.group === name);
          if (entries.length === 0) return null;
          return (
            <div key={name}>
              <CommandSeparator />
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
                  </CommandItem>
                ))}
              </CommandGroup>
            </div>
          );
        })}
      </CommandList>
      <div className="flex items-center gap-4 border-t border-[var(--jv-border)] px-4 py-2 text-[11.5px] text-[var(--jv-text-faint)]">
        <span className="inline-flex items-center gap-1">
          <Search className="h-3 w-3" aria-hidden /> Cerca anche dentro le trascrizioni dei video
        </span>
        <span className="ml-auto">↑↓ sposta · ↵ apri · Esc chiudi</span>
      </div>
    </CommandDialog>
  );
}
