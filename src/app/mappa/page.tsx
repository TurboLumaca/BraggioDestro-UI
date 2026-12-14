"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { MapPromptBar } from "@/components/jarvis/map-prompt-bar";
import { THEME_CLASS, ThemeProvider, useTheme } from "@/components/jarvis/chat/theme";
import { cn } from "@/lib/utils";
import { Menu } from "lucide-react";
import { Sidebar, MobileSidebar } from "@/components/jarvis/sidebar";
import { OrbitalNav } from "@/components/jarvis/orbital-nav";
import { SectionWindowBody, windowMeta } from "@/components/jarvis/section-window";
import { WindowLayer, useElementSize, useWindowManager } from "@/components/jarvis/windows";
import { CommandPalette } from "@/components/jarvis/command-palette";
import { useWheelFront } from "@/components/jarvis/use-wheel-front";
import { NAV_PARENT_OF, NAV_TREE, isComingSoon } from "@/lib/jarvis/data";
import { setPendingVideoTarget } from "@/lib/jarvis/controllers/video-controller";

/*
  ── Braggio Destro · Home "Nucleo orbitale" (mockup interattivo, ALPHA) ─────────
  L'ellisse 16:9 È la navigazione e resta SEMPRE l'interfaccia piena:
  anello esterno = 4 macro aree (sempre visibili e cliccabili), anello
  interno = sottocategorie dell'area in evidenza, nucleo = posizione
  attuale. Modello di navigazione:
  · click su un'area → le sue sottocategorie compaiono al centro;
  · click su un'altra area → si apre quella;
  · RICLICK sull'area attiva → si torna alle sole 4 macro aree (nucleo);
  · click su una sottocategoria → si apre una FINESTRA sopra l'ellisse.
    Le finestre sono libere come su un desktop: si trascinano, si
    ridimensionano, cambiano formato, si minimizzano nella dock, si
    agganciano ai bordi e se ne possono tenere aperte quante si vuole
    (vedi window-manager.tsx). Ricliccare una sottocategoria già aperta
    la porta in primo piano.
  Con le finestre aperte la ruota resta sullo sfondo; TENENDO PREMUTO Option
  (⌥, Alt fuori da Mac) passa davanti, le finestre si attenuano e sfocano, e
  al rilascio tutto torna com'era (vedi use-wheel-front.ts). Con
  Option premuto, un clic su un settore apre la sua finestra.
  I 4 perimetri (LBC, Genio, P.IVA, Privato) sono TAG: visione d'insieme
  di default, filtro opzionale nella barra di ogni finestra.
  Dati fittizi SRS, vista OWNER, con le date riportate a oggi
  (lib/jarvis/sections/scenario.ts).
*/

function JarvisMap() {
  const { theme } = useTheme();
  /* Fuoco dell'ellisse: "home" (le 4 macro aree) oppure una macro area
     con il suo anello interno. Le finestre aperte sono stato a parte. */
  const [activeNav, setActiveNav] = useState("home");
  const mainRef = useRef<HTMLElement>(null);
  const bounds = useElementSize(mainRef);
  const { wins, topId, layouts, api } = useWindowManager(bounds);
  /* Stesso array finché cambiano solo posizioni e misure: trascinare una
     finestra non deve ridisegnare ruota e barra laterale a ogni movimento. */
  const openKey = wins.map((w) => w.id).join("|");
  const openIds = useMemo(() => (openKey ? openKey.split("|") : []), [openKey]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  /* Ruota in primo piano finché è premuto Option/Alt.
     Palette e menu mobile la sospendono: non restano mai sotto una ruota "bloccata". */
  const { front: wheelFront, isApple } = useWheelFront({
    enabled: true,
    suspended: paletteOpen || mobileNavOpen,
  });
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setToday(new Date()));
    return () => cancelAnimationFrame(raf);
  }, []);

  const openWindow = useCallback(
    (id: string) => {
      const parent = NAV_PARENT_OF[id];
      if (!parent) return;
      setActiveNav(parent);
      api.open(id);
    },
    [api],
  );

  const openPair = useCallback(
    (ids: string[]) => {
      ids.forEach((id) => {
        const parent = NAV_PARENT_OF[id];
        if (parent) {
          setActiveNav(parent);
          api.open(id);
        }
      });
      requestAnimationFrame(() => api.tile());
    },
    [api],
  );

  /* Deep-link da Chat Principale o link esterni: /mappa?open=archivio-video&video=<id>&t=<sec>.
     Letto una volta sola, fuori dal corpo dell'effetto. */
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current) return;
    const params = new URLSearchParams(window.location.search);
    const openParam = params.get("open");
    const videoParam = params.get("video");
    const tParam = Number.parseInt(params.get("t") ?? "0", 10);
    const raf = requestAnimationFrame(() => {
      deepLinked.current = true;
      if (videoParam) {
        setPendingVideoTarget({ videoId: videoParam, startSec: Number.isFinite(tParam) && tParam > 0 ? tParam : 0 });
        openWindow("archivio-video");
      } else if (openParam && NAV_PARENT_OF[openParam]) {
        openWindow(openParam);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [openWindow]);
  /* Scorciatoie globali: Ctrl+K palette · Esc chiude la finestra in primo
     piano, senza finestre riporta al nucleo */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        /* Esc dentro un menu, un popover o un dialogo chiude quello, non la finestra. */
        const t = e.target as HTMLElement | null;
        if (t?.closest?.('[role="menu"],[role="dialog"],[role="listbox"]')) return;
        /* Esc mentre si scrive (commenti, ricerche) non deve chiudere la finestra. */
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (topId) api.close(topId);
        else if (activeNav !== "home") setActiveNav("home");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeNav, topId, api]);

  /* Navigazione: le macro aree con sottocategorie SONO un toggle (ricliccare
     l'area attiva riporta alle 4 macro aree, cliccarne un'altra apre le sue
     sottocategorie). Una sottocategoria — o una macro senza sottocategorie,
     come Ufficio — apre la sua finestra: se è già aperta la porta in primo
     piano (e la riapre se era minimizzata). A livello di macro l'ellisse
     resta pienamente navigabile, quindi i 4 anelli sono sempre raggiungibili. */
  const navigate = useCallback(
    (id: string) => {
      if (id === "home") {
        setActiveNav("home");
        return;
      }
      const parent = NAV_PARENT_OF[id];
      if (!parent) return;
      /* Coming soon: la voce resta visibile ma non apre nulla. */
      if (isComingSoon(id)) return;
      const isSub = parent !== id;
      const hasSubs = (NAV_TREE.find((s) => s.id === id)?.subs.length ?? 0) > 0;
      if (isSub || !hasSubs) {
        setActiveNav(parent);
        api.open(id);
        return;
      }
      setActiveNav((prev) => (prev === id ? "home" : id));
    },
    [api],
  );

  /* Dalla palette si apre sempre: un'area già attiva resta aperta invece di richiudersi. */
  const openFromPalette = useCallback(
    (id: string) => {
      const hasSubs = (NAV_TREE.find((s) => s.id === id)?.subs.length ?? 0) > 0;
      if (hasSubs) setActiveNav(id);
      else navigate(id);
    },
    [navigate],
  );

  const renderBody = useCallback((id: string) => <SectionWindowBody id={id} onNavigate={navigate} />, [navigate]);

  return (
    /* reducedMotion="user": con prefers-reduced-motion Motion tiene solo
       opacità e colore e salta spostamenti, scale e rotazioni ovunque. */
    <MotionConfig reducedMotion="user">
    <div className={cn(THEME_CLASS[theme], "relative flex h-dvh flex-col overflow-hidden bg-[var(--jv-bg)] text-[var(--jv-ink)]")}>
      <div className="jv-stripe" style={{ ["--u" as string]: "0.3px" }} aria-hidden />
      {/* Senza barra in alto, su telefono il menu si apre da questo bottone. */}
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        aria-label="Apri il menu di navigazione"
        className="neu-raised absolute left-3 top-3 z-30 flex size-10 items-center justify-center rounded-full border border-[var(--jv-border)] bg-[var(--jv-surface)] text-[var(--jv-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70 md:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>

      <div className="flex min-h-0 flex-1">
        <Sidebar active={topId ?? activeNav} onSelect={navigate} />

        {/* Scena orbitale: schermata unica, esplorazione tridimensionale */}
        <main ref={mainRef} className="relative isolate min-w-0 flex-1 overflow-hidden" aria-label="Area principale">
          <div className="absolute inset-0" style={{ zIndex: wheelFront ? 50 : 0 }} data-wheel-front={wheelFront ? "true" : "false"}>
            <OrbitalNav
              active={activeNav}
              openIds={openIds}
              onNavigate={navigate}
              onOpenPalette={() => setPaletteOpen(true)}
              onQuickPair={openPair}
              today={today}
              front={wheelFront}
            />
          </div>

          {/* Desktop delle finestre: sopra l'ellisse, che resta il fondale. Il
              contenitore non intercetta i click: solo finestre e dock sì.
              Con Option premuto le finestre si sfocano leggermente ma restano riconoscibili. */}
          <div
            className="pointer-events-none absolute inset-0 z-20 transition-[opacity,filter] duration-200 motion-reduce:transition-none"
            style={wheelFront ? { opacity: 0.7, filter: "blur(2.5px) saturate(0.7)" } : undefined}
          >
            <WindowLayer
              wins={wins}
              topId={topId}
              bounds={bounds}
              layouts={layouts}
              api={api}
              getMeta={windowMeta}
              renderBody={renderBody}
            />
          </div>

          {/* Velo tra finestre e ruota: stacca la ruota dallo sfondo (non intercetta i click). */}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 z-40 bg-[color-mix(in_oklab,var(--jv-bg)_35%,transparent)] transition-opacity duration-200 motion-reduce:transition-none",
              wheelFront ? "opacity-100" : "opacity-0",
            )}
          />

          {/* Suggerimento discreto: solo con finestre aperte. Il testo cambia con
              lo stato (non solo colore); lo stato è annunciato anche agli screen reader. */}
          {wins.length > 0 && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-[60] hidden md:block">
              <p
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium backdrop-blur-sm transition-colors duration-200 motion-reduce:transition-none",
                  wheelFront
                    ? "border-[var(--jv-cobalt)] bg-[var(--jv-surface)] text-[var(--jv-ink)]"
                    : "border-[var(--jv-border)] bg-[color-mix(in_oklab,var(--jv-surface)_82%,transparent)] text-[var(--jv-text-dim)]",
                )}
              >
                <span>{wheelFront ? "Rilascia" : "Tieni premuto"}</span>
                <kbd className="jv-num rounded border border-[var(--jv-border)] bg-[var(--jv-slate)] px-1.5 py-px text-[10px] text-[var(--jv-ink)]" aria-hidden>
                  {isApple ? "⌥" : "Alt"}
                </kbd>
                <span className="sr-only">{isApple ? "Option" : "Alt"}</span>
                <span>{wheelFront ? "per tornare alle finestre" : "per portare la ruota in primo piano e aprire i settori"}</span>
              </p>
            </div>
          )}
          <span role="status" aria-live="polite" className="sr-only">
            {wheelFront ? "Ruota in primo piano. Rilascia il tasto per tornare alle finestre." : ""}
          </span>
        </main>
      </div>

      {/* Barra per le domande: sempre in fondo, la risposta si legge nella chat. */}
      <MapPromptBar />

      <MobileSidebar
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        active={topId ?? activeNav}
        onSelect={navigate}
      />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onNavigate={openFromPalette} />
    </div>
    </MotionConfig>
  );
}

export default function JarvisHome() {
  return (
    <ThemeProvider>
      <JarvisMap />
    </ThemeProvider>
  );
}
