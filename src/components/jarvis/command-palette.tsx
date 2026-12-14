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
import { COMMANDS, type CommandEntry } from "@/lib/jarvis/data";
import {
  searchBackendTranscripts,
  setPendingVideoTarget,
} from "@/lib/jarvis/controllers/video-controller";
import type { BackendVideoSearchHit } from "@/lib/jarvis/gateways/video-gateway";
import { useToast } from "@/hooks/use-toast";

/*
  Ricerca globale (Ctrl+K / Cmd+K):
  - Navigazione immediata verso tutte le 12 sezioni/sotto-sezioni di /mappa.
  - Ricerca live FTS5 su tutte le 83 serate dell'Archivio Video (con salto diretto al minuto esatto).
  - Azioni rapide, contatti e fatture.
*/

const GROUPS: Array<{ name: string; icon: LucideIcon }> = [
  { name: "Azioni rapide", icon: Zap },
  { name: "Navigazione", icon: Compass },
  { name: "Contatti", icon: UserRound },
  { name: "Fatture SDI", icon: Receipt },
];

const ALL_SECTIONS: Array<{ id: string; label: string; hint: string; keywords: string }> = [
  { id: "soldi", label: "Vai a Soldi", hint: "Panoramica cassa, uscite e F24", keywords: "finanza cassa soldi" },
  { id: "liquidita", label: "Vai a Liquidità", hint: "Saldi conti e margine libero reale", keywords: "liquidita conti saldo margine sdi" },
  { id: "fisco", label: "Vai a Fisco e F24", hint: "Scadenze F24 e ritenute d'acconto", keywords: "fisco f24 tasse imposte ritenute" },
  { id: "costi-fissi", label: "Vai a Costi fissi", hint: "Affitti, polizze, abbonamenti e utenze", keywords: "costi fissi affitti polizze utenze" },
  { id: "rimborsi", label: "Vai a Rimborsi", hint: "Nota spese mensile e rimborsi collaboratori", keywords: "rimborsi nota spese trasferte" },
  { id: "ufficio", label: "Vai a Ufficio e collaboratori", hint: "Postazioni, aule e contatti segreteria", keywords: "ufficio collaboratori sale postazioni tutor" },
  { id: "riunioni", label: "Vai a Riunioni", hint: "Agenda di oggi, note e archivio video", keywords: "riunioni agenda calendario" },
  { id: "riunioni-future", label: "Vai a Riunioni future", hint: "Prossimi incontri e conflitti orario", keywords: "riunioni future calendario appuntamenti" },
  { id: "riunioni-note", label: "Vai a Note riunioni", hint: "Decisioni, azioni e compiti estratti", keywords: "note riunioni azioni compiti verbali" },
  { id: "archivio-video", label: "Vai a Archivio video", hint: "83 serate con trascrizioni FTS5, AI QA e Dispense PDF", keywords: "video serate academy trascrizioni pdf dispensa" },
  { id: "progetti", label: "Vai a Progetti", hint: "Lavori in corso e avanzamento", keywords: "progetti milestone avanzamento" },
  { id: "monitor-braggio", label: "Vai a Monitor Braggio", hint: "Stato servizi, disco, AI e database", keywords: "monitor stato sistema disco database ai" },
];

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function matchEntries(value: string, search: string, keywords?: string[]) {
  const hay = fold(`${value} ${(keywords ?? []).join(" ")}`);
  const words = fold(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  if (!words.every((w) => hay.includes(w))) return 0;
  return words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(hay)) ? 1 : 0.5;
}

const NAV_TARGETS: Record<string, string> = Object.fromEntries(
  ALL_SECTIONS.map((s) => [s.label, s.id]),
);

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
  const [ftsHits, setFtsHits] = useState<BackendVideoSearchHit[]>([]);
  const [searchingFts, setSearchingFts] = useState(false);

  useEffect(() => {
    const q = search.trim();
    if (!open || q.length < 2) {
      setFtsHits([]);
      setSearchingFts(false);
      return;
    }
    let cancelled = false;
    setSearchingFts(true);
    const timer = setTimeout(() => {
      void searchBackendTranscripts(q).then((hits) => {
        if (cancelled) return;
        setFtsHits(hits.slice(0, 6));
        setSearchingFts(false);
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, search]);

  const run = (entry: CommandEntry) => {
    const target = NAV_TARGETS[entry.label];
    onOpenChange(false);
    if (target) {
      onNavigate?.(target);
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
      title="Ricerca globale JARVIS"
      description="Cerca tra sezioni, trascrizioni delle 83 serate, contatti e fatture"
      className="top-[12%] max-w-[660px] translate-y-0 border-[var(--jv-border)] bg-[var(--popover)] shadow-[0_30px_80px_-30px_rgba(11,59,140,0.45)]"
    >
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Cerca sezioni, parole nelle 83 serate (FTS5), contatti, fatture…"
      />
      <CommandList className="max-h-[440px]">
        <CommandEmpty>
          {searchingFts ? "Ricerca nelle 83 serate in corso…" : "Nessun risultato. Prova con una parola chiave o una sezione."}
        </CommandEmpty>

        {ftsHits.length > 0 && (
          <>
            <CommandGroup heading="Trascrizioni 83 serate (FTS5 live)">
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

        <CommandGroup heading="Navigazione rapida (12 sezioni)">
          {ALL_SECTIONS.map((sec) => (
            <CommandItem
              key={sec.id}
              value={`Navigazione ${sec.label}`}
              keywords={[sec.hint, ...sec.keywords.split(" ")]}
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
          <Search className="h-3 w-3" aria-hidden /> FTS5 attivo su tutte le 83 serate
        </span>
        <span className="ml-auto">↑↓ sposta · ↵ apri · Esc chiudi</span>
      </div>
    </CommandDialog>
  );
}
