"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Columns2, LayoutGrid, Minimize2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { type WinState } from "./state";
import type { SavedLayout } from "./layouts-storage";
import type { WindowApi } from "./use-window-manager";
import type { WindowMeta } from "./window-frame";

/* ── Dock: finestre aperte + disposizioni ───────────────────────────── */

export function Dock({
  wins,
  topId,
  getMeta,
  api,
  layouts,
}: {
  wins: WinState[];
  topId: string | null;
  getMeta: (id: string) => WindowMeta;
  api: WindowApi;
  layouts: SavedLayout[];
}) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const allMinimized = wins.length > 0 && wins.every((w) => w.minimized);
  const visibleCount = wins.filter((w) => !w.minimized).length;

  const save = () => {
    const finalName = name.trim() || `Disposizione ${layouts.length + 1}`;
    api.saveLayout(finalName);
    setName("");
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="neu-raised pointer-events-auto absolute inset-y-0 right-3 my-auto h-fit max-h-[calc(100%-1.5rem)] z-[100000] flex w-44 flex-col items-stretch gap-1 overflow-y-auto rounded-xl border border-[var(--jv-border)] bg-[color-mix(in_oklab,var(--jv-surface)_92%,transparent)] p-1 shadow-[0_10px_30px_rgba(15,23,42,0.18)] backdrop-blur-md"
      role="toolbar"
      aria-label="Finestre aperte e disposizioni"
    >
      <button
        type="button"
        title="Riduce a icona tutte le finestre e lascia vedere la ruota. Per riaprirne una, cliccala qui sotto."
        aria-pressed={allMinimized}
        onClick={() => api.minimizeAll()}
        className={cn(
          "flex h-8 w-full shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
          allMinimized
            ? "bg-[var(--jv-cobalt)] text-[var(--jv-on-accent)]"
            : "text-[var(--jv-ink)] hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)]",
        )}
      >
        <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">Riduci tutte</span>
      </button>

      <span className="my-0.5 h-px w-full shrink-0 bg-[var(--jv-border)]" aria-hidden />

      {wins.map((w) => {
        const m = getMeta(w.id);
        const Icon = m.icon;
        const isTop = topId === w.id;
        return (
          <button
            key={w.id}
            type="button"
            title={
              isTop
                ? `${m.title} · clic per minimizzare`
                : w.minimized
                  ? `${m.title} (minimizzata) · clic per riaprire`
                  : m.title
            }
            onClick={() => (isTop ? api.minimize(w.id) : api.focus(w.id))}
            aria-pressed={isTop}
            className={cn(
              "relative flex h-8 w-full shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
              isTop
                ? "bg-[var(--jv-cobalt)] text-[var(--jv-on-accent)]"
                : w.minimized
                  ? "text-[var(--jv-text-dim)] hover:bg-[var(--jv-inset)] hover:text-[var(--jv-ink)]"
                  : "text-[var(--jv-ink)] hover:bg-[var(--jv-inset)]",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="max-w-[120px] truncate">{m.title}</span>
            {w.minimized && (
              <span className="hidden text-[10px] text-[var(--jv-text-faint)] md:inline">· min</span>
            )}
          </button>
        );
      })}

      <span className="my-0.5 h-px w-full shrink-0 bg-[var(--jv-border)]" aria-hidden />

      <button
        type="button"
        title={visibleCount < 2 ? "Servono almeno due finestre aperte" : "Dispone le finestre aperte una accanto all'altra, senza sovrapporle"}
        disabled={visibleCount < 2}
        onClick={() => api.tile()}
        className="flex h-8 w-full shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
      >
        <Columns2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">Metti affiancate</span>
      </button>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Disposizioni delle finestre"
            title="Disposizioni delle finestre"
            className="flex h-8 w-full shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">Disposizioni</span>
          </button>
        </PopoverTrigger>
        <PopoverContent side="left" align="end" className="w-72 p-3">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 text-[12px]"
              disabled={wins.every((w) => w.minimized)}
              onClick={() => {
                api.tile();
                setOpen(false);
              }}
            >
              Affianca
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 text-[12px]"
              disabled={wins.length === 0}
              onClick={() => {
                api.closeAll();
                setOpen(false);
              }}
            >
              Chiudi tutte
            </Button>
          </div>

          <p className="mt-3 text-[11px] font-medium text-[var(--jv-text-faint)]">Disposizioni salvate</p>
          {layouts.length === 0 ? (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--jv-text-dim)]">
              Nessuna ancora. Sistema le finestre come vuoi e salvale qui sotto: potrai riaprirle con un clic.
            </p>
          ) : (
            <ul className="mt-1.5 flex max-h-44 flex-col gap-0.5 overflow-y-auto">
              {layouts.map((l) => (
                <li key={l.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      api.applyLayout(l);
                      setOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-[var(--jv-ink)] outline-none transition-colors hover:bg-[var(--jv-inset)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                  >
                    <Check className="h-3 w-3 shrink-0 text-transparent group-hover:text-[var(--jv-cobalt)]" aria-hidden />
                    <span className="truncate">{l.name}</span>
                    <span className="jv-num ml-auto shrink-0 text-[11px] text-[var(--jv-text-faint)]">
                      {l.items.length} {l.items.length === 1 ? "finestra" : "finestre"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Elimina la disposizione ${l.name}`}
                    onClick={() => api.deleteLayout(l.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--jv-text-faint)] outline-none transition-colors hover:bg-[var(--jv-orange-soft)] hover:text-[var(--jv-amber-ink)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (wins.length > 0) save();
            }}
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome della disposizione"
              aria-label="Nome della disposizione"
              maxLength={40}
              className="h-8 text-[12.5px]"
            />
            <Button type="submit" size="sm" disabled={wins.length === 0} className="shrink-0 text-[12px]">
              Salva
            </Button>
          </form>
          {wins.length === 0 && (
            <p className="mt-1.5 text-[11.5px] text-[var(--jv-text-faint)]">Apri almeno una finestra per salvarne la disposizione.</p>
          )}
        </PopoverContent>
      </Popover>
    </motion.div>
  );
}

