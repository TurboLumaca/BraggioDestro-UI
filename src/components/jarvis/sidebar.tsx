"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { memo, useRef, useState } from "react";
import {
  Pin,
  PinOff,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NAV_TREE, type NavItem } from "@/lib/jarvis/data";
import { cn } from "@/lib/utils";
import { useLiveNavBadge } from "@/lib/jarvis/hooks/use-video-count";
import { staggerContainer, staggerItem } from "./motion-primitives";
import { ThemeMenu } from "./chat/theme-menu";
import { SECTION_ICONS, SUB_ICONS } from "./nav-icons";

export interface SidebarProps {
  active: string;
  onSelect: (id: string) => void;
}

function badgeClasses(tone?: string) {
  if (tone === "critica") {
    return "bg-red-500/15 text-red-700 dark:text-red-300";
  }
  return tone === "attenzione"
    ? "bg-[var(--jv-orange-soft)] text-[var(--jv-amber-ink)]"
    : "bg-[color-mix(in_oklab,var(--jv-steel)_35%,transparent)] text-[var(--jv-text-dim)]";
}

/* ── Barra laterale compattabile ─────────────────────────────────────────
   Gerarchia visiva: sezioni principali a livello 1, sottocategorie
   indentate a livello 2 (l'equivalente testuale dell'anello interno
   dell'ellisse). Animazione larghezza con Motion (236px ↔ 68px). */

/* Etichetta al passaggio del mouse: shadcn Tooltip (Radix). Con show=false
   rende solo il figlio, così la barra estesa non ha tooltip ridondanti. */
function Tip({
  label,
  show = true,
  side = "right",
  children,
}: {
  label: string;
  show?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  children: React.ReactElement;
}) {
  /* Il Tooltip resta sempre montato: se comparisse e sparisse insieme alla
     barra, i bottoni verrebbero ricreati a ogni apertura e chiusura. */
  return (
    <Tooltip open={show ? undefined : false}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

function NavSubBadge({
  id,
  badge,
  badgeTone,
}: {
  id: string;
  badge?: string;
  badgeTone?: "attenzione" | "neutro" | "critica";
}) {
  const display = useLiveNavBadge(id, badge);
  if (!display) return null;
  return (
    <span className={cn("jv-num rounded-full px-1.5 py-px text-[10px] leading-4", badgeClasses(badgeTone))}>
      {display}
    </span>
  );
}

function SidebarBase({ active, onSelect }: SidebarProps) {
  /* Scorrimento: al passaggio del mouse la barra si apre e si richiude da
     sola. Il bottone la fissa aperta; ricliccandolo torna a scorrere. */
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  /* Il menu del tema è portato fuori dalla barra: finché è aperto la barra resta aperta. */
  const [menuOpen, setMenuOpen] = useState(false);
  const collapsed = !pinned && !hovered && !menuOpen;
  const asideRef = useRef<HTMLElement>(null);
  /* Alla chiusura del menu il mouse può essere già fuori dalla barra senza che
     mouseleave sia scattato (il menu è un portale): si rilegge dove si trova. */
  const onMenuOpenChange = (open: boolean) => {
    setMenuOpen(open);
    if (!open) setHovered(asideRef.current?.matches(":hover") ?? false);
  };

  const renderMain = (section: { id: string; label: string; subs: NavItem[] }) => {
    const Icon = SECTION_ICONS[section.id] ?? LayoutDashboard;
    const isActive = active === section.id;
    const childActive = section.subs.some((s) => s.id === active);
    return (
      <li key={section.id}>
        <Tip show={collapsed} label={section.label} side="right">
        <button
          type="button"
          onClick={() => onSelect(section.id)}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "group relative flex w-full items-center gap-2.5 rounded-md text-[13.5px] outline-none transition-colors duration-200",
            collapsed ? "justify-center px-2 py-2.5" : "px-2.5 py-2",
            "focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
            isActive || childActive
              ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
              : "text-[var(--jv-text-dim)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
          )}
        >
          {(isActive || childActive) && (
            <motion.span
              layoutId="nav-active-rail"
              className="jv-stripe-v absolute -left-0.5 top-1/2 -translate-y-1/2 rounded-[1px]"
              style={{ ["--u" as string]: "0.6px", height: 22 }}
              transition={{ type: "spring", stiffness: 480, damping: 34 }}
            />
          )}
          <Icon className="h-[17px] w-[17px] shrink-0" />
          {!collapsed && (
            <span className="flex-1 whitespace-nowrap text-left font-medium">{section.label}</span>
          )}
          {!collapsed && section.subs.length > 0 && (
            <span className="jv-num text-[10px] text-[var(--jv-text-faint)]">{section.subs.length}</span>
          )}
        </button>
        </Tip>

        {/* Sottocategorie indentate (visibili da barra estesa) */}
        {!collapsed && section.subs.length > 0 && (
          <ul className="mb-1 ml-[26px] mt-0.5 space-y-0.5 border-l border-[var(--jv-border)] pl-2.5">
            {section.subs.map((sub) => {
              const SubIcon = SUB_ICONS[sub.id] ?? LayoutDashboard;
              const isSubActive = active === sub.id;
              return (
                <li key={sub.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(sub.id)}
                    aria-current={isSubActive ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px] outline-none transition-colors duration-200",
                      "focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                      isSubActive
                        ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
                        : "text-[var(--jv-text-faint)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
                    )}
                  >
                    <SubIcon
                      className={cn("h-3.5 w-3.5 shrink-0", isSubActive && "text-[var(--jv-cobalt)]")}
                      aria-hidden
                    />
                    <span className="flex-1 whitespace-nowrap text-left">{sub.label}</span>
                    <NavSubBadge id={sub.id} badge={sub.badge} badgeTone={sub.badgeTone} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  return (
    /* Segnaposto: occupa solo la larghezza compatta (o quella piena se fissata),
       così aprire la barra al passaggio del mouse non ridimensiona la scena. */
    <motion.div
      className="relative hidden shrink-0 md:block"
      initial={false}
      animate={{ width: pinned ? 236 : 68 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
    >
    <motion.aside
      ref={asideRef}
      initial={false}
      animate={{ width: collapsed ? 68 : 236 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="absolute inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-[var(--jv-border)] bg-[var(--sidebar)]"
      aria-label="Navigazione principale"
      data-collapsed={collapsed}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Marca + toggle compattazione */}
      <div
        className={cn(
          "flex items-center gap-3 border-b border-[var(--jv-border)] pb-4 pt-5",
          collapsed ? "justify-center px-2" : "px-5",
        )}
      >
        <motion.img
          src="/core-mark.svg"
          alt=""
          width={38}
          height={38}
          className="shrink-0 rounded-lg"
          animate={false}
        />
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: 0.08 }}
            className="min-w-0 leading-tight"
          >
            <p className="font-display text-[15px] font-bold tracking-[0.22em] text-[var(--jv-ink)]">JARVIS</p>
            <p className="jv-label mt-0.5 whitespace-nowrap">Piattaforma di controllo</p>
          </motion.div>
        )}
        {!collapsed && (
          <Tip label={pinned ? "Sblocca: la barra torna a scorrere" : "Fissa la barra aperta"} side="right">
            <button
              type="button"
              onClick={() => setPinned((v) => !v)}
              aria-pressed={pinned}
              aria-label={pinned ? "Sblocca la barra laterale" : "Fissa la barra laterale"}
              className={cn(
                "ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
                pinned
                  ? "jv-btn-primary border-[var(--jv-midnight)]"
                  : "border-[var(--jv-chrome)] bg-[var(--jv-surface)] text-[var(--jv-text-dim)] shadow-[0_1px_2px_rgba(15,23,42,0.08)] hover:border-[var(--jv-cobalt)]/60 hover:text-[var(--jv-cobalt)]",
              )}
            >
              {pinned ? <PinOff className="h-3.5 w-3.5" aria-hidden /> : <Pin className="h-3.5 w-3.5" aria-hidden />}
            </button>
          </Tip>
        )}
      </div>

      {/* Navigazione: sezioni + sottocategorie indentate */}
      <motion.nav
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.ul variants={staggerItem} className="space-y-0.5">
          <li className="mb-2">
            <Tip show={collapsed} label="Torna alla chat">
              <Link
                href="/"
                className={cn(
                  "neu-raised flex w-full items-center gap-2.5 rounded-md border border-[var(--jv-border)] bg-[var(--jv-surface)] text-[13.5px] font-medium text-[var(--jv-cobalt)] outline-none transition-colors hover:bg-[var(--jv-ice-soft)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                  collapsed ? "justify-center px-2 py-2.5" : "px-2.5 py-2",
                )}
              >
                <MessageSquare className="h-[17px] w-[17px] shrink-0" aria-hidden />
                {!collapsed && <span className="flex-1 whitespace-nowrap text-left">Torna alla chat</span>}
              </Link>
            </Tip>
          </li>
          <li>
            <Tip show={collapsed} label="Nucleo">
            <button
              type="button"
              onClick={() => onSelect("home")}
              aria-current={active === "home" ? "page" : undefined}
              className={cn(
                "group relative flex w-full items-center gap-2.5 rounded-md text-[13.5px] outline-none transition-colors duration-200",
                collapsed ? "justify-center px-2 py-2.5" : "px-2.5 py-2",
                "focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70",
                active === "home"
                  ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
                  : "text-[var(--jv-text-dim)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
              )}
            >
              {active === "home" && (
                <motion.span
              layoutId="nav-active-rail"
              className="jv-stripe-v absolute -left-0.5 top-1/2 -translate-y-1/2 rounded-[1px]"
              style={{ ["--u" as string]: "0.6px", height: 22 }}
                  transition={{ type: "spring", stiffness: 480, damping: 34 }}
                />
              )}
              <LayoutDashboard className="h-[17px] w-[17px] shrink-0" />
              {!collapsed && <span className="flex-1 whitespace-nowrap text-left font-medium">Nucleo</span>}
            </button>
            </Tip>
          </li>
          {NAV_TREE.map(renderMain)}
        </motion.ul>
      </motion.nav>

      {/* Utente e ruolo (Owner: accesso totale, Sezione 2.2 SRS) */}
      <div className={cn("border-t border-[var(--jv-border)] p-3", collapsed && "px-2")}>
        <div className="mb-2">
          <ThemeMenu expanded={!collapsed} onOpenChange={onMenuOpenChange} />
        </div>
        {collapsed ? (
          <Tip label="Luca Braggion, Titolare">
            <Avatar className="mx-auto h-9 w-9">
              <AvatarFallback className="bg-[color-mix(in_oklab,var(--jv-cobalt)_10%,transparent)] font-display text-[13px] font-bold text-[var(--jv-cobalt)]">LB</AvatarFallback>
            </Avatar>
          </Tip>
        ) : (
          <>
            <div className="relative flex items-center gap-3 rounded-md bg-[var(--jv-inset)] px-3 py-2.5">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="bg-[color-mix(in_oklab,var(--jv-cobalt)_10%,transparent)] font-display text-[13px] font-bold text-[var(--jv-cobalt)]">LB</AvatarFallback>
              </Avatar>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[13px] font-medium text-[var(--jv-ink)]">Luca Braggion</p>
                <p className="jv-label mt-0.5 flex items-center gap-1 whitespace-nowrap">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--jv-amber-ink)]" aria-hidden />
                  Titolare
                </p>
              </div>
            </div>
            <p className="jv-label mt-2 px-1 leading-relaxed">
              I dati restano su hardware del cliente, nessuna porta aperta
            </p>
          </>
        )}
      </div>
    </motion.aside>
    </motion.div>
  );
}

/* ── Navigazione mobile (drawer) ────────────────────────────────────── */

export function MobileSidebar({
  open,
  onOpenChange,
  active,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[280px] border-[var(--jv-border)] bg-[var(--sidebar)] p-0">
        <SheetHeader className="flex flex-row items-center gap-3 border-b border-[var(--jv-border)] px-5 pb-4 pt-5">
          <img src="/core-mark.svg" alt="" width={34} height={34} className="rounded-lg" />
          <SheetTitle className="font-display text-[15px] font-bold tracking-[0.22em] text-[var(--jv-ink)]">
            JARVIS
          </SheetTitle>
          <SheetDescription className="sr-only">Navigazione principale</SheetDescription>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigazione principale (mobile)">
          <ul className="space-y-0.5">
            <li className="mb-2">
              <Link
                href="/"
                className="neu-raised flex w-full items-center gap-2.5 rounded-md border border-[var(--jv-border)] px-2.5 py-2 text-[13.5px] font-medium text-[var(--jv-cobalt)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
              >
                <MessageSquare className="h-[17px] w-[17px] shrink-0" aria-hidden />
                Torna alla chat
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onSelect("home");
                  onOpenChange(false);
                }}
                aria-current={active === "home" ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] outline-none transition-colors",
                  active === "home"
                    ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
                    : "text-[var(--jv-text-dim)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
                )}
              >
                <LayoutDashboard className="h-[17px] w-[17px] shrink-0" />
                <span className="flex-1 text-left font-medium">Nucleo</span>
              </button>
            </li>
            {NAV_TREE.map((section) => {
              const Icon = SECTION_ICONS[section.id] ?? LayoutDashboard;
              const isActive = active === section.id;
              const childActive = section.subs.some((s) => s.id === active);
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(section.id);
                      if (section.subs.length === 0) onOpenChange(false);
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] outline-none transition-colors",
                      isActive || childActive
                        ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
                        : "text-[var(--jv-text-dim)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
                    )}
                  >
                    <Icon className="h-[17px] w-[17px] shrink-0" />
                    <span className="flex-1 text-left font-medium">{section.label}</span>
                    {section.subs.length > 0 && (
                      <span className="jv-num text-[10px] text-[var(--jv-text-faint)]">{section.subs.length}</span>
                    )}
                  </button>
                  {section.subs.length > 0 && (
                    <ul className="ml-[26px] mt-0.5 space-y-0.5 border-l border-[var(--jv-border)] pl-2.5">
                      {section.subs.map((sub) => {
                        const SubIcon = SUB_ICONS[sub.id] ?? LayoutDashboard;
                        const isSubActive = active === sub.id;
                        return (
                          <li key={sub.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelect(sub.id);
                                onOpenChange(false);
                              }}
                              aria-current={isSubActive ? "page" : undefined}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px] outline-none transition-colors",
                                isSubActive
                                  ? "bg-[color-mix(in_oklab,var(--jv-cobalt)_8%,transparent)] text-[var(--jv-cobalt)]"
                                  : "text-[var(--jv-text-faint)] hover:bg-[color-mix(in_oklab,var(--jv-cobalt)_5%,transparent)] hover:text-[var(--jv-cobalt)]",
                              )}
                            >
                              <SubIcon
                                className={cn("h-3.5 w-3.5 shrink-0", isSubActive && "text-[var(--jv-cobalt)]")}
                                aria-hidden
                              />
                              <span className="flex-1 text-left">{sub.label}</span>
                              <NavSubBadge id={sub.id} badge={sub.badge} badgeTone={sub.badgeTone} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

/* memo: non si ridisegna mentre si spostano le finestre della mappa. */
export const Sidebar = memo(SidebarBase);
