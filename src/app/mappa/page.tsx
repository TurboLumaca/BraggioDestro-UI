"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { TopBar } from "@/components/jarvis/topbar";
import { Sidebar, MobileSidebar } from "@/components/jarvis/sidebar";
import { OrbitalNav } from "@/components/jarvis/orbital-nav";
import { SectionWindowBody, windowMeta } from "@/components/jarvis/section-window";
import { WindowLayer, useElementSize, useWindowManager } from "@/components/jarvis/window-manager";
import { AssistantDrawer } from "@/components/jarvis/assistant-drawer";
import { CommandPalette } from "@/components/jarvis/command-palette";
import { NAV_PARENT_OF, NAV_TREE } from "@/lib/jarvis/data";

/*
  ── JARVIS · Home "Nucleo orbitale" (mockup interattivo, ALPHA) ─────────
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
  I 4 perimetri (LBC, Genio, P.IVA, Privato) sono TAG: visione d'insieme
  di default, filtro opzionale nella barra di ogni finestra.
  Scenario dati: mercoledì 03/12/2026, vista OWNER, dati fittizi SRS.
*/

function useIsWide() {
  const [isWide, setIsWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1536px)");
    const update = () => setIsWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isWide;
}

export default function JarvisHome() {
  /* Fuoco dell'ellisse: "home" (le 4 macro aree) oppure una macro area
     con il suo anello interno. Le finestre aperte sono stato a parte. */
  const [activeNav, setActiveNav] = useState("home");
  const mainRef = useRef<HTMLElement>(null);
  const bounds = useElementSize(mainRef);
  const { wins, topId, layouts, api } = useWindowManager(bounds);
  const openIds = useMemo(() => wins.map((w) => w.id), [wins]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [today, setToday] = useState<Date | null>(null);
  const isWide = useIsWide();

  useEffect(() => {
    const raf = requestAnimationFrame(() => setToday(new Date()));
    return () => cancelAnimationFrame(raf);
  }, []);

  /* Su desktop 2xl l'assistente resta aperto per default (cassetto persistente). */
  const assistantAutoRef = useRef(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (isWide && !assistantAutoRef.current) {
        setAssistantOpen(true);
        assistantAutoRef.current = true;
      }
      if (!isWide && assistantAutoRef.current) {
        setAssistantOpen(false);
        assistantAutoRef.current = false;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isWide]);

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

  return (
    /* reducedMotion="user": con prefers-reduced-motion Motion tiene solo
       opacità e colore e salta spostamenti, scale e rotazioni ovunque. */
    <MotionConfig reducedMotion="user">
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--jv-bg)] text-[var(--jv-ink)]">
      <TopBar
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenMenu={() => setMobileNavOpen(true)}
      />
      <div className="jv-stripe" style={{ ["--u" as string]: "0.3px" }} aria-hidden />

      <div className="flex min-h-0 flex-1">
        <Sidebar active={topId ?? activeNav} onSelect={navigate} />

        {/* Scena orbitale: schermata unica, esplorazione tridimensionale */}
        <main ref={mainRef} className="relative min-w-0 flex-1 overflow-hidden" aria-label="Area principale">
          <OrbitalNav
            active={activeNav}
            openIds={openIds}
            onNavigate={navigate}
            listening={listening}
            onToggleListening={() => {
              setListening((v) => !v);
              if (!assistantOpen && isWide) setAssistantOpen(true);
            }}
            today={today}
          />

          {/* Desktop delle finestre: sopra l'ellisse, che resta il fondale. Il
              contenitore non intercetta i click: solo finestre e dock sì. */}
          <WindowLayer
            wins={wins}
            topId={topId}
            bounds={bounds}
            layouts={layouts}
            api={api}
            getMeta={windowMeta}
            renderBody={(id) => <SectionWindowBody id={id} onNavigate={navigate} />}
          />
        </main>

        {/* Cassetto assistente: persistente su 2xl, overlay sotto 2xl */}
        <AssistantDrawer
          open={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          listening={listening}
          onToggleListening={() => setListening((v) => !v)}
          isWide={isWide}
        />
      </div>

      <MobileSidebar
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        active={topId ?? activeNav}
        onSelect={navigate}
      />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onNavigate={navigate} />
    </div>
    </MotionConfig>
  );
}
