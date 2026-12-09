"use client";

import { CalendarDays, MessageSquarePlus, MonitorSmartphone } from "lucide-react";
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
import { matchEntries } from "@/components/jarvis/command-palette";
import { AREAS, AREA_LABEL, type Area, type Bubble } from "@/lib/jarvis/chat/types";
import { AREA_ICONS } from "./area-sidebar";
import { bubbleHeading } from "./bubble-card";
import { SUGGESTIONS } from "./suggestions";

export interface ChatPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tutte le bolle della cronologia, la più recente per prima. */
  bubbles: Bubble[];
  onGoArea: (area: Area) => void;
  onFill: (text: string, area: Area) => void;
  onOpenBubble: (bubble: Bubble) => void;
}

const Keys = ({ keys, label }: { keys: string; label: string }) => (
  <span className="flex items-center gap-1.5">
    <kbd className="jv-num rounded bg-[var(--jv-slate)] px-1.5 py-0.5 text-[10px] text-[var(--jv-text-dim)]">
      {keys}
    </kbd>
    {label}
  </span>
);

/*
  Ricerca (Ctrl+K o Cmd+K) su cmdk: salta a un'area, riprende una richiesta
  di esempio o riapre una bolla della cronologia. Il filtro è per
  sottostringhe, senza badare a maiuscole e accenti.
*/
export function ChatPalette({ open, onOpenChange, bubbles, onGoArea, onFill, onOpenBubble }: ChatPaletteProps) {
  const done = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };

  const examples = AREAS.flatMap((a) => (SUGGESTIONS[a.id] ?? []).map((text) => ({ area: a.id, text })));

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      filter={matchEntries}
      title="Ricerca"
      description="Cerca un'area, una richiesta di esempio o una bolla della cronologia"
      className="top-[12%] max-w-[640px] translate-y-0 border-[var(--jv-border)] bg-[var(--popover)] shadow-[0_30px_80px_-30px_rgba(11,59,140,0.45)]"
    >
      <CommandInput placeholder="Cerca un'area, una prenotazione o una nota" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nessun risultato. Prova con il nome di una stanza o di una persona.</CommandEmpty>

        <CommandGroup heading="Aree">
          {AREAS.map((a) => {
            const Icon = AREA_ICONS[a.id];
            return (
              <CommandItem
                key={a.id}
                value={`Aree Vai a ${a.label}`}
                keywords={[a.hint]}
                onSelect={done(() => onGoArea(a.id))}
                className="gap-3 py-2 text-[13px]"
              >
                <Icon className="!size-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-[var(--jv-ink)]">Vai a {a.label}</span>
                  <span className="jv-label truncate">{a.hint}</span>
                </div>
                <CommandShortcut>Apri</CommandShortcut>
              </CommandItem>
            );
          })}
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Richieste di esempio">
          {examples.map((e) => (
            <CommandItem
              key={e.text}
              value={`Richiesta ${e.text}`}
              keywords={[AREA_LABEL[e.area]]}
              onSelect={done(() => onFill(e.text, e.area))}
              className="gap-3 py-2 text-[13px]"
            >
              <MessageSquarePlus className="!size-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-[var(--jv-ink)]">{e.text}</span>
                <span className="jv-label">{AREA_LABEL[e.area]}</span>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>

        {bubbles.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Bolle della cronologia">
              {bubbles.map((b) => {
                const h = bubbleHeading(b);
                const Icon = b.kind === "booking" ? MonitorSmartphone : CalendarDays;
                return (
                  <CommandItem
                    key={b.id}
                    value={`Bolla ${b.id} ${h.kind} ${h.title}`}
                    keywords={[h.meta, b.kind === "meeting-note" ? b.preview.noteText : "", AREA_LABEL[b.area]]}
                    onSelect={done(() => onOpenBubble(b))}
                    className="gap-3 py-2 text-[13px]"
                  >
                    <Icon className="!size-4 shrink-0 text-[var(--jv-cobalt)]" aria-hidden />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium text-[var(--jv-ink)]">{h.title}</span>
                      <span className="jv-label truncate">
                        {h.kind}, {h.meta}
                      </span>
                    </div>
                    <CommandShortcut>Apri</CommandShortcut>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}
      </CommandList>
      <div className="flex items-center gap-4 border-t border-[var(--jv-border)] px-4 py-2 text-[11.5px] text-[var(--jv-text-faint)]">
        <Keys keys="↑↓" label="per scegliere" />
        <Keys keys="↵" label="per aprire" />
        <Keys keys="esc" label="per chiudere" />
      </div>
    </CommandDialog>
  );
}
