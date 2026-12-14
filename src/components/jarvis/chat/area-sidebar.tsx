"use client";

import { ThemeMenu } from "./theme-menu";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  FolderKanban,
  Map as MapIcon,
  Pin,
  PinOff,
  RotateCcw,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AREAS, type Area } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";
import { BrandMark, BrandWordmark } from "../brand";

const ICONS: Record<Area, LucideIcon> = {
  soldi: Wallet,
  collaboratori: Users,
  riunioni: Video,
  progetti: FolderKanban,
};

const COLLAPSED = 64;
const EXPANDED = 256;

export interface AreaSidebarProps {
  area: Area;
  onSelect: (area: Area) => void;
  counts: Record<Area, number>;
  onReset: () => void;
}

/* Tooltip che compare solo a barra compatta, quando le etichette non si leggono. */
function Tip({ label, show, children }: { label: string; show: boolean; children: React.ReactNode }) {
  return (
    <Tooltip open={show ? undefined : false}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

/*
  Barra laterale: a riposo mostra solo le icone, si apre scorrendo al
  passaggio del mouse (o con la tastiera) e si richiude all'uscita. La
  puntina la tiene aperta e sposta il contenuto. La scelta dell'area non
  cambia pagina: dice a Braggio Destro di che cosa si parla nel prossimo messaggio.
*/
export function AreaSidebar({ area, onSelect, counts, onReset }: AreaSidebarProps) {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  const expanded = pinned || hover || focusIn;

  const label = (text: string, extra?: string) => (
    <span
      className={cn(
        "min-w-0 flex-1 whitespace-nowrap transition-opacity duration-150",
        expanded ? "opacity-100 delay-100" : "opacity-0",
        extra,
      )}
    >
      {text}
    </span>
  );

  return (
    /* Segnaposto: occupa solo la larghezza compatta, o quella piena se fissata. */
    <motion.div
      className="relative hidden shrink-0 md:block"
      animate={{ width: pinned ? EXPANDED : COLLAPSED }}
      initial={false}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
    >
      <motion.aside
        aria-label="Aree"
        className="neu-side absolute inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-[var(--jv-border)] bg-[var(--jv-surface)]"
        initial={false}
        animate={{
          width: expanded ? EXPANDED : COLLAPSED,
          boxShadow: expanded && !pinned ? "12px 0 30px -18px rgb(11 59 140 / 0.35)" : "0 0 0 0 rgb(11 59 140 / 0)",
        }}
        transition={{ type: "spring", stiffness: 420, damping: 38 }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setFocusIn(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusIn(false);
        }}
      >
        <div className="flex h-[60px] shrink-0 items-center gap-2 border-b border-[var(--jv-border)] px-3">
          <span className="flex size-10 shrink-0 items-center justify-center">
            <BrandMark className="size-8" />
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 transition-opacity duration-150",
              expanded ? "opacity-100 delay-100" : "opacity-0",
            )}
          >
            <BrandWordmark />
          </span>
          {expanded && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant={pinned ? "default" : "outline"}
                  onClick={() => setPinned((p) => !p)}
                  aria-pressed={pinned}
                  aria-label={pinned ? "Lascia scorrere la barra laterale" : "Tieni aperta la barra laterale"}
                  className="size-8 shrink-0 rounded-full"
                >
                  {pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {pinned ? "Lascia scorrere la barra" : "Tieni aperta la barra"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Aree">
          {AREAS.map((a, i) => {
            const Icon = ICONS[a.id];
            const active = a.id === area;
            return (
              <Tip key={a.id} label={a.label} show={!expanded}>
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.15 + i * 0.08 }}
                  onClick={() => onSelect(a.id)}
                  aria-current={active ? "true" : undefined}
                  aria-label={a.label}
                  className={cn(
                    "group relative flex h-12 w-full items-center gap-3 rounded-xl text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                    active ? "text-[var(--jv-ink)]" : "text-[var(--jv-text-dim)] hover:bg-[var(--jv-inset)]",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="area-active"
                      className="neu-inset absolute inset-0 rounded-xl bg-[var(--jv-ice-soft)]"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    >
                      <span className="jv-stripe-v absolute inset-y-2 left-0" style={{ ["--u" as string]: "0.3px" }} />
                    </motion.span>
                  )}
                  <span
                    className={cn(
                      "relative flex size-10 shrink-0 items-center justify-center rounded-xl",
                      active ? "text-[var(--jv-cobalt)]" : "group-hover:text-[var(--jv-cobalt)]",
                    )}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span
                    className={cn(
                      "relative min-w-0 flex-1 transition-opacity duration-150",
                      expanded ? "opacity-100 delay-100" : "opacity-0",
                    )}
                  >
                    <span className="block whitespace-nowrap text-[14px] font-semibold">{a.label}</span>
                    <span className="block truncate text-[11.5px] text-[var(--jv-text-faint)]">{a.hint}</span>
                  </span>
                  {expanded && counts[a.id] > 0 && (
                    <span
                      className="jv-num relative pr-3 text-[11px] text-[var(--jv-text-faint)]"
                      title="Richieste in questa area"
                    >
                      {counts[a.id]}
                    </span>
                  )}
                </motion.button>
              </Tip>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-[var(--jv-border)] px-3 py-3">
          <Tip label="Vista a mappa" show={!expanded}>
            <Link
              href="/mappa"
              className="flex h-10 items-center gap-3 rounded-lg text-[12.5px] text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
            >
              <span className="flex size-10 shrink-0 items-center justify-center">
                <MapIcon className="size-4" aria-hidden />
              </span>
              {label("Vista a mappa")}
            </Link>
          </Tip>
          <ThemeMenu expanded={expanded} />
          <ResetDemo onReset={onReset} expanded={expanded} label={label("Ripristina dati demo")} />
          <div className="flex h-12 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center">
              <Avatar className="size-8">
                <AvatarFallback className="bg-[var(--jv-cobalt)] text-[11px] font-semibold text-[var(--jv-on-accent)]">LB</AvatarFallback>
              </Avatar>
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 transition-opacity duration-150",
                expanded ? "opacity-100 delay-100" : "opacity-0",
              )}
            >
              <span className="block truncate text-[13px] font-semibold text-[var(--jv-ink)]">Luca Braggion</span>
              <span className="block text-[11px] text-[var(--jv-text-faint)]">Amministratore</span>
            </span>
          </div>
        </div>
      </motion.aside>
    </motion.div>
  );
}

function ResetDemo({
  onReset,
  expanded,
  label,
}: {
  onReset: () => void;
  expanded: boolean;
  label: React.ReactNode;
}) {
  return (
    <AlertDialog>
      <Tip label="Ripristina dati demo" show={!expanded}>
        <AlertDialogTrigger asChild>
          <button
            type="button"
            className="flex h-10 w-full items-center gap-3 rounded-lg text-left text-[12.5px] text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-cobalt)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
          >
            <span className="flex size-10 shrink-0 items-center justify-center">
              <RotateCcw className="size-4" aria-hidden />
            </span>
            {label}
          </button>
        </AlertDialogTrigger>
      </Tip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Ripristinare i dati demo?</AlertDialogTitle>
          <AlertDialogDescription>
            La cronologia di questo browser viene cancellata e il gestionale torna ai dati di partenza, senza le
            prenotazioni e le note fatte finora.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annulla</AlertDialogCancel>
          <AlertDialogAction onClick={onReset}>Ripristina dati demo</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* Su telefono la barra laterale diventa una riga di schede sotto l'intestazione. */
export function AreaTabs({ area, onSelect }: Pick<AreaSidebarProps, "area" | "onSelect">) {
  return (
    <Tabs
      value={area}
      onValueChange={(v) => onSelect(v as Area)}
      className="shrink-0 gap-0 border-b border-[var(--jv-border)] bg-[var(--jv-surface)] md:hidden"
    >
      <TabsList
        aria-label="Aree"
        className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-2"
      >
        {AREAS.map((a) => {
          const Icon = ICONS[a.id];
          return (
            <TabsTrigger
              key={a.id}
              value={a.id}
              className="h-auto flex-none rounded-full border border-[var(--jv-border)] bg-[var(--jv-inset)] px-3 py-1.5 text-[13px] text-[var(--jv-text-dim)] data-[state=active]:border-[var(--jv-cobalt)] data-[state=active]:bg-[var(--jv-cobalt)] data-[state=active]:text-[var(--jv-on-accent)] data-[state=active]:shadow-none"
            >
              <Icon className="size-3.5" aria-hidden />
              {a.label}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}

export { ICONS as AREA_ICONS };
