"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  FolderKanban,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { OrbitTravelers, useDrawOnSectors } from "./anime-primitives";
import { CoreSummary } from "./core-summary";
import { SUB_ICONS } from "./nav-icons";
import { NAV_TREE, NAV_PARENT_OF } from "@/lib/jarvis/data";
import { fmtDate, fmtWeekday, greeting } from "@/lib/jarvis/format";
import { cn } from "@/lib/utils";
import { useLiveNavBadge } from "@/lib/jarvis/hooks/use-video-count";

/*
  ── Navigazione orbitale ("schermata unica esplorabile") ────────────────
  Lo schermo è 16:9: i cerchi concentrici diventano un ELLISSE allargata
  che sfrutta tutta la larghezza disponibile.
    · anello esterno (ruggine)  → le 4 MACRO AREE: Soldi, Ufficio e
      collaboratori, Riunioni, Progetti — sempre visibili e CLICCABILI;
    · anello interno (arancio)  → le SOTTOCATEGORIE dell'area in evidenza,
      compaiono al centro quando si entra in un'area;
    · nucleo centrale (ghiaccio) → posizione attuale + assistente vocale.
  Modello di navigazione (toggle):
    · click su un'area → le sue sottocategorie compaiono al centro;
    · click su un'altra area → si apre quella;
    · RICLICK sull'area attiva → si torna alle sole 4 macro aree;
    · click su una sottocategoria → si apre la scheda di contenuto,
      ma l'ellisse resta visibile dietro (attenuata).
  Con finestre aperte la ruota sta sullo sfondo: la porta davanti, a
  piena opacità e cliccabile, il tasto Option (⌥/Alt) tenuto premuto (prop `front`,
  gestita in page.tsx con use-wheel-front.ts). L'hover non la sposta mai.
  Esplorazione tridimensionale invariata: parallasse col puntatore,
  zoom di profondità con la rotella, transizioni Motion e supporto a
  prefers-reduced-motion.
*/

/* ── Geometria dell'ellisse (viewBox 1200×760, 0° = ore 12, orario) ── */

const VBW = 1200;
const VBH = 760;
const CX = 600;
const CY = 380;
const ASPECT = VBW / VBH;

const OUTER = { rx: 560, ry: 344, band: 46, accent: "var(--jv-cobalt)", hot: "var(--jv-cobalt-bright)", active: "var(--jv-midnight)", baseOpacity: 0.16 };
const INNER = { rx: 412, ry: 228, band: 34, accent: "var(--jv-cobalt-bright)", hot: "var(--jv-cobalt)", active: "var(--jv-midnight)", baseOpacity: 0.2 };

/* Profondità dei tre piani lungo l'asse Z (tunnel verso il nucleo) */
const Z_OUTER = -28;
const Z_INNER = -118;
const Z_CORE = -198;
const TRAVEL = 330;

const rnd = (n: number) => Number(n.toFixed(2));

/* Punto sull'ellisse: 0° in alto, senso orario */
function ell(rx: number, ry: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: rnd(CX + rx * Math.sin(rad)), y: rnd(CY - ry * Math.cos(rad)) };
}

/* Arco ellittico campionato (polilinea: stesso risultato visivo, pointer
   events affidabili e stringhe stabili tra server e client). */
function ellipseArc(rx: number, ry: number, startDeg: number, endDeg: number, samples = 72) {
  const span = endDeg - startDeg;
  if (span >= 359.9) {
    const a = ell(rx, ry, 90);
    const b = ell(rx, ry, 270);
    return `M ${a.x} ${a.y} A ${rx} ${ry} 0 1 1 ${b.x} ${b.y} A ${rx} ${ry} 0 1 1 ${a.x} ${a.y}`;
  }
  const parts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = ell(rx, ry, startDeg + (span * i) / samples);
    parts.push(`${i === 0 ? "M" : "L"} ${p.x} ${p.y}`);
  }
  return parts.join(" ");
}

/* Tacche decorative lungo l'ellisse */
function Ticks({ count, rx, ry, color, opacity }: { count: number; rx: number; ry: number; color: string; opacity: number }) {
  const r = (n: number) => Number(n.toFixed(2));
  return (
    <g opacity={opacity}>
      {Array.from({ length: count }).map((_, i) => {
        const deg = (i / count) * 360;
        const rad = (deg * Math.PI) / 180;
        const nx = Math.sin(rad);
        const ny = -Math.cos(rad);
        const long = i % 6 === 0;
        const len = long ? 9 : 5;
        return (
          <line
            key={i}
            x1={r(CX + rx * nx)}
            y1={r(CY + ry * ny)}
            x2={r(CX + (rx + len) * nx)}
            y2={r(CY + (ry + len) * ny)}
            stroke={color}
            strokeWidth={long ? 1.6 : 0.8}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/* ── Modello di navigazione (sezioni ▸ sottocategorie) ──────────────── */

interface NavSector {
  id: string;
  label: string;
  icon: LucideIcon;
  desc: string;
  badge?: string;
  badgeTone?: "attenzione" | "neutro";
  mid: number;
  start: number;
  end: number;
}

/* Sezioni principali: distribuite sui 4 quadranti dell'ellisse esterna */
const MAIN_SECTORS: NavSector[] = [
  { id: "riunioni", label: "Riunioni", icon: Video, mid: 0, start: -44, end: 44, desc: "Riunioni future, note e archivio video", badge: "2 oggi", badgeTone: "neutro" },
  { id: "soldi", label: "Soldi", icon: Wallet, mid: 90, start: 46, end: 134, desc: "Liquidità, fisco, costi fissi e rimborsi", badge: "F24 16/12", badgeTone: "attenzione" },
  { id: "ufficio", label: "Ufficio e collaboratori", icon: Users, mid: 180, start: 136, end: 224, desc: "Collaboratori, postazioni, contatti e agenda", badge: "3 sale", badgeTone: "neutro" },
  { id: "progetti", label: "Progetti", icon: FolderKanban, mid: 270, start: 226, end: 314, desc: "Progetti attivi dello studio", badge: "85%", badgeTone: "neutro" },
];

/* Sottocategorie di una sezione: settori equispaziati sull'anello interno.
   Percorsi calcolati a livello di modulo (stringhe stabili per hydration). */
function subSectors(mainId: string): NavSector[] {
  const section = NAV_TREE.find((s) => s.id === mainId);
  if (!section || section.subs.length === 0) return [];
  const n = section.subs.length;
  const window = 360 / n;
  return section.subs.map((sub, i) => ({
    id: sub.id,
    label: sub.label,
    icon: SUB_ICONS[sub.id] ?? FolderKanban,
    desc: "",
    badge: sub.badge,
    badgeTone: sub.badgeTone === "attenzione" ? "attenzione" : sub.badge ? "neutro" : undefined,
    mid: (i + 0.5) * window,
    start: i * window + 1.5,
    end: (i + 1) * window - 1.5,
  }));
}

const MAIN_PATHS = MAIN_SECTORS.map((s) => ellipseArc(OUTER.rx, OUTER.ry, s.start, s.end));
const MAIN_CHIPS = MAIN_SECTORS.map((s) => ell(OUTER.rx, OUTER.ry, s.mid));
const SUB_PATHS: Record<string, string[]> = Object.fromEntries(
  NAV_TREE.map((s) => [s.id, subSectors(s.id).map((sub) => ellipseArc(INNER.rx, INNER.ry, sub.start, sub.end))]),
);
const SUB_CHIPS: Record<string, Array<{ x: number; y: number }>> = Object.fromEntries(
  NAV_TREE.map((s) => [s.id, subSectors(s.id).map((sub) => ell(INNER.rx, INNER.ry, sub.mid))]),
);

/* ── Etichetta-settore accessibile (button HTML in coordinate polari) ─ */

function SectorChip({
  sector,
  pos,
  active,
  hovered,
  onHover,
  onNavigate,
  tone,
}: {
  sector: NavSector;
  pos: { x: number; y: number };
  active: boolean;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onNavigate: (id: string) => void;
  tone: "main" | "sub";
}) {
  const Icon = sector.icon;
  const displayBadge = useLiveNavBadge(sector.id, sector.badge);
  return (
    <div
      className="pointer-events-auto absolute z-10"
      style={{ left: `${(pos.x / VBW) * 100}%`, top: `${(pos.y / VBH) * 100}%`, transform: "translate(-50%, -50%)" }}
    >
      <motion.button
        type="button"
        onClick={() => onNavigate(sector.id)}
        onFocus={() => onHover(sector.id)}
        onBlur={() => onHover(null)}
        data-sector={sector.id}
        /* L'hover del puntatore NON usa mouseenter/mouseleave: la parallasse e
           le animazioni spostano il chip sotto un cursore fermo e farebbero
           scattare enter/leave in continuazione. Lo gestisce la scena, solo
           quando il mouse si muove davvero (onPointerMove dell'ellisse). */
        aria-label={sector.desc ? `${sector.label}. ${sector.desc}.` : sector.label}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)] sm:px-3 sm:py-1.5 sm:text-[11.5px]",
          "neu-raised shadow-[0_1px_2px_rgb(15_23_42/0.08),0_8px_16px_-10px_color-mix(in_oklab,var(--jv-cobalt)_35%,transparent)]",
          tone === "main" && "font-semibold tracking-wide",
          active
            ? "jv-btn-primary border-[var(--jv-midnight)]"
            : hovered
              ? "border-[var(--jv-cobalt)] bg-[var(--jv-surface)] text-[var(--jv-cobalt)]"
              : "border-[var(--jv-chrome)] bg-[var(--jv-surface)] text-[var(--jv-ink)] hover:border-[var(--jv-cobalt)]/60 hover:text-[var(--jv-cobalt)]",
        )}
        animate={{ scale: hovered ? 1.08 : 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
      >
        <Icon className="h-3 w-3 shrink-0" aria-hidden />
        <span>{sector.label}</span>
        {displayBadge && (
          <span
            className={cn(
              "jv-num rounded-full px-1.5 py-px text-[9.5px] leading-4",
              sector.badgeTone === "attenzione"
                ? "bg-[var(--jv-orange-soft)] text-[var(--jv-amber-ink)]"
                : "bg-[var(--jv-slate)] text-[var(--jv-text-dim)]",
            )}
          >
            {displayBadge}
          </span>
        )}
      </motion.button>
    </div>
  );
}

/* ── Piano di un anello: traccia + settori + decorazioni + etichette ─── */

interface LayerSpec {
  key: string;
  rx: number;
  ry: number;
  sectors: NavSector[];
  paths: string[];
  chips: Array<{ x: number; y: number }>;
  geom: typeof OUTER;
  z: MotionValue<number>;
  opacity: MotionValue<number>;
  filter?: MotionValue<string>;
  entranceDelay: number;
  tone: "main" | "sub";
}

function RingLayer({
  spec,
  active,
  openIds,
  hovered,
  onHover,
  onNavigate,
  reduce,
}: {
  spec: LayerSpec;
  active: string;
  openIds: readonly string[];
  hovered: string | null;
  onHover: (id: string | null) => void;
  onNavigate: (id: string) => void;
  reduce: boolean;
}) {
  const { geom, rx, ry } = spec;
  const spin = (duration: number) =>
    reduce ? {} : { duration, repeat: Infinity, ease: "linear" as const };

  /* Anime.js: le bande dei settori si disegnano all'apertura dell'anello
     (l'anello interno più in fretta, perché compare al passaggio del mouse). */
  const svgRef = useRef<SVGSVGElement>(null);
  useDrawOnSectors(svgRef, {
    duration: spec.tone === "main" ? 1300 : 650,
    delay: spec.entranceDelay * 1000,
  });

  return (
    <motion.div
      className="pointer-events-none absolute inset-0"
      style={{ z: spec.z, opacity: spec.opacity, filter: spec.filter, transformStyle: "preserve-3d" }}
    >
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={reduce ? false : { scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: spec.entranceDelay, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <svg ref={svgRef} viewBox={`0 0 ${VBW} ${VBH}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {/* traccia di fondo dell'anello */}
          <ellipse cx={CX} cy={CY} rx={rx} ry={ry} fill="none" stroke="var(--jv-steel)" strokeOpacity="0.14" strokeWidth={geom.band} />
          {/* filetti cobalto sui bordi della banda: finitura di precisione */}
          <ellipse cx={CX} cy={CY} rx={rx + geom.band / 2} ry={ry + geom.band / 2} fill="none" stroke="var(--jv-cobalt)" strokeOpacity="0.32" strokeWidth="1" />
          <ellipse cx={CX} cy={CY} rx={rx - geom.band / 2} ry={ry - geom.band / 2} fill="none" stroke="var(--jv-cobalt)" strokeOpacity="0.32" strokeWidth="1" />

          {/* decorazione: anello tratteggiato in controlrotazione */}
          <motion.g style={{ originX: `${CX}px`, originY: `${CY}px` }} animate={{ rotate: -360 }} transition={spin(88)}>
            <ellipse
              cx={CX}
              cy={CY}
              rx={rx + geom.band / 2 + 14}
              ry={ry + geom.band / 2 + 14}
              fill="none"
              stroke={geom.accent}
              strokeOpacity="0.22"
              strokeWidth="1.2"
              strokeDasharray="4 10"
            />
          </motion.g>
          <motion.g style={{ originX: `${CX}px`, originY: `${CY}px` }} animate={{ rotate: 360 }} transition={spin(120)}>
            <Ticks count={72} rx={rx - geom.band / 2 - 8} ry={ry - geom.band / 2 - 8} color="var(--jv-steel)" opacity={0.75} />
          </motion.g>

          {/* settori navigabili */}
          {spec.sectors.map((s, i) => {
            const isActive = active === s.id || openIds.includes(s.id);
            const isHot = hovered === s.id || isActive;
            return (
              <path
                key={s.id}
                d={spec.paths[i]}
                fill="none"
                stroke={isActive ? geom.active : isHot ? geom.hot : geom.accent}
                strokeWidth={geom.band}
                strokeLinecap="butt"
                pointerEvents="stroke"
                className="jv-arc"
                data-sector={s.id}
                style={{
                  strokeOpacity: isActive ? 0.92 : isHot ? 0.5 : geom.baseOpacity,
                  filter: isHot ? `drop-shadow(0 4px 10px color-mix(in oklab, ${geom.hot} 25%, transparent))` : undefined,
                }}
                aria-hidden
              />
            );
          })}

          {/* Anime.js: due luci percorrono l'ellisse lungo il suo tracciato */}
          <OrbitTravelers
            d={ellipseArc(rx, ry, 0, 360)}
            count={2}
            duration={spec.tone === "main" ? 32000 : 22000}
            color="var(--jv-cobalt-bright)"
          />
        </svg>

        {/* etichette dei settori (riconoscimento testuale, guida P0) */}
        {spec.sectors.map((s, i) => (
          <SectorChip
            key={s.id}
            sector={s}
            pos={spec.chips[i]}
            active={active === s.id || openIds.includes(s.id)}
            hovered={hovered === s.id}
            onHover={onHover}
            onNavigate={onNavigate}
            tone={spec.tone}
          />
        ))}
      </motion.div>
    </motion.div>
  );
}

/* ── Scena completa ─────────────────────────────────────────────────── */

const NO_OPEN_IDS: readonly string[] = [];

export interface OrbitalNavProps {
  active: string;
  /* Sottocategorie con una finestra aperta: restano evidenziate sull'anello. */
  openIds?: readonly string[];
  onNavigate: (id: string) => void;
  /* Apre la finestra di un settore su cui il puntatore si ferma con Option premuto. */
  onDwellOpen?: (id: string) => void;
  onOpenPalette?: () => void;
  onQuickPair?: (ids: string[]) => void;
  today: Date | null;
  /* Ruota portata davanti alle finestre (Option/Alt tenuto premuto): la scena torna a piena opacità. */
  front?: boolean;
}

const DWELL_MS = 450;

export function OrbitalNav({
  active,
  openIds = NO_OPEN_IDS,
  onNavigate,
  onDwellOpen,
  onOpenPalette,
  onQuickPair,
  today,
  front = false,
}: OrbitalNavProps) {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  /* Hover smorzato: l'anello interno si chiude solo quando il puntatore
     ESCE dalla scena (400 ms di grazia), non quando lascia un chip:
     la parallasse 3D sposta leggermente i chip e causerebbe lampeggi.
     L'hover riguarda solo l'anello interno: non porta la ruota davanti
     alle finestre (quello lo fa solo Option/Alt premuto). */
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleHover = (id: string | null) => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    if (id !== null) {
      setHovered(id);
      return;
    }
    hoverTimer.current = setTimeout(() => setHovered(null), 400);
  };
  useEffect(() => () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
  }, []);

  /* misure della scena: rettangolo 16:9-ish che riempie l'area centrale */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setBox({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* L'ellisse riempie la larghezza e sfonda leggermente ai bordi; su
     schermi stretti resta interamente visibile (chip raggiungibili). */
  const sceneW = box.w && box.h
    ? box.w < 700
      ? Math.max(340, box.w * 0.96)
      : Math.min(box.w * 1.06, box.h * 0.96 * ASPECT)
    : 0;
  const sceneH = sceneW / ASPECT;

  /* Anello interno: sottocategorie della sezione in evidenza
     (hover su un settore/chip, oppure sezione/sottocategoria attiva).
     L'id dell'hover viene sempre normalizzato alla sezione madre:
     passare su un chip di sottocategoria non smonta l'anello. */
  const focusId = hovered ?? (active !== "home" ? (NAV_PARENT_OF[active] ?? active) : null);
  const focusedMain = focusId ? (NAV_PARENT_OF[focusId] ?? focusId) : null;
  const subSectorsShown = focusedMain ? subSectors(focusedMain) : [];
  const subPathsShown = focusedMain ? (SUB_PATHS[focusedMain] ?? []) : [];
  const subChipsShown = focusedMain ? (SUB_CHIPS[focusedMain] ?? []) : [];

  /* parallasse leggera col puntatore (solo mouse; mai con reduced motion) */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotX = useSpring(useTransform(py, [-0.5, 0.5], [16, 6]), { stiffness: 55, damping: 16 });
  const rotY = useSpring(useTransform(px, [-0.5, 0.5], [-8, 8]), { stiffness: 55, damping: 16 });

  const dwellTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dwellId = useRef<string | null>(null);
  const clearDwell = () => {
    if (dwellTimer.current) clearTimeout(dwellTimer.current);
    dwellTimer.current = null;
    dwellId.current = null;
  };
  useEffect(() => {
    if (!front) clearDwell();
    return () => {
      if (dwellTimer.current) clearTimeout(dwellTimer.current);
    };
  }, [front]);

  /* Click sui settori dell'anello: la parallasse inclina la scena appena il
     puntatore arriva, e tra pressione e rilascio il settore può spostarsi, così
     il browser non genera il click sul settore. Si ricorda quindi il settore
     sotto il puntatore alla pressione e si naviga lì. I chip (bottoni) hanno
     il proprio onClick. */
  const downSector = useRef<string | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    downSector.current = el?.closest("button") ? null : (el?.closest<HTMLElement>("[data-sector]")?.dataset.sector ?? null);
  };
  const onSceneClick = (e: React.MouseEvent) => {
    const id = downSector.current;
    downSector.current = null;
    if (!id || (e.target as HTMLElement).closest("button")) return;
    onNavigate(id);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    /* Settore sotto il puntatore, letto solo quando il mouse si muove: a mouse
       fermo l'anello interno non può aprirsi e chiudersi da solo. Fuori da ogni
       settore non si cambia nulla: l'anello si chiude all'uscita dalla scena. */
    const sectorEl = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-sector]");
    const sectorId = sectorEl?.dataset.sector;
    if (sectorId) handleHover(sectorId);
    /* Option premuto (ruota davanti): fermarsi su un settore ne apre la finestra. */
    if (front && onDwellOpen && sectorId) {
      if (dwellId.current !== sectorId) {
        clearDwell();
        dwellId.current = sectorId;
        dwellTimer.current = setTimeout(() => onDwellOpen(sectorId), DWELL_MS);
      }
    } else {
      clearDwell();
    }
    if (reduce) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    px.set((e.clientX - rect.left) / rect.width - 0.5);
    py.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  const onPointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  /* zoom di profondità: rotella (0–100%), limitato e smorzato */
  const depth = useMotionValue(0);
  const depthSpring = useSpring(depth, reduce ? { stiffness: 500, damping: 45 } : { stiffness: 60, damping: 17 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = Math.min(1, Math.max(0, depth.get() + e.deltaY * 0.0016));
      depth.set(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [depth]);

  /* trasformazioni dei tre piani (la corsa rende il tuffo verso il nucleo) */
  const outerZ = useTransform(depthSpring, (d) => Z_OUTER + d * TRAVEL);
  const innerZ = useTransform(depthSpring, (d) => Z_INNER + d * TRAVEL);
  const coreZ = useTransform(depthSpring, (d) => Z_CORE + d * TRAVEL);
  const outerOp = useTransform(depthSpring, [0, 0.75, 1], [1, 0.4, 0.08]);
  const innerOp = useTransform(depthSpring, [0, 1], [1, 0.45]);
  const coreOp = useTransform(depthSpring, [0, 1], [1, 0.72]);


  /* La scena si attenua SOLO quando è aperta la scheda di una
     sottocategoria: a livello di macro area l'ellisse resta l'interfaccia
     piena — i 4 anelli macro sono sempre visibili e cliccabili, e il
     toggle di ritorno (ricliccare l'area attiva) vive in page.tsx.
     Con la ruota in primo piano (Option/Alt premuto) l'attenuazione si annulla.
     Con la scheda aperta la scena MANTIENE la geometria di home (nessuno
     scale): i chip delle macro aree restano esattamente dove sono a home,
     fuori dalla portata del pannello centrale. */
  const dimmed = active !== "home" && NAV_PARENT_OF[active] !== active;

  return (
    <div
      ref={wrapRef}
      role="group"
      aria-label="Navigazione orbitale JARVIS: ellisse tridimensionale. Sezioni sull'anello esterno, sottocategorie su quello interno. Tab per passare ai settori, rotella per la profondità, click per entrare."
      className="absolute inset-0 overflow-hidden"
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onClick={onSceneClick}
      onPointerLeave={() => {
        clearDwell();
        onPointerLeave();
        handleHover(null);
      }}
    >
      {/* fondale: reticolo + vignettatura */}
      <div className="jv-grid-bg pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{ background: "radial-gradient(ellipse 62% 58% at 50% 46%, transparent 40%, color-mix(in oklab, var(--jv-bg) 70%, transparent) 100%)" }}
      />

      {/* scena 3D */}
      <div className="pointer-events-none absolute inset-0" style={{ perspective: 1100 }}>
        <motion.div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d", willChange: "transform" }}
        >
          <motion.div
            className="pointer-events-none relative"
            style={{ width: sceneW || 1, height: sceneH || 1, transformStyle: "preserve-3d" }}
            animate={
              dimmed && !front
                ? { opacity: 0.5 }
                : { opacity: 1 }
            }
            transition={{ duration: reduce ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <RingLayer
              spec={{
                key: "outer",
                rx: OUTER.rx,
                ry: OUTER.ry,
                sectors: MAIN_SECTORS,
                paths: MAIN_PATHS,
                chips: MAIN_CHIPS,
                geom: OUTER,
                z: outerZ,
                opacity: outerOp,
                entranceDelay: 0.05,
                tone: "main",
              }}
              active={active}
              openIds={openIds}
              hovered={hovered}
              onHover={handleHover}
              onNavigate={onNavigate}
              reduce={!!reduce}
            />

            {/* anello interno: sottocategorie della sezione in evidenza */}
            <AnimatePresence mode="wait">
              {subSectorsShown.length > 0 && (
                <motion.div
                  key={focusedMain ?? "none"}
                  /* pointer-events-none: il wrapper copre tutta la scena e
                     NON deve intercettare i click — senza questo attributo
                     bloccherebbe i chip delle macro aree sull'anello
                     esterno quando si è dentro un'area. */
                  className="pointer-events-none absolute inset-0"
                  initial={reduce ? false : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <RingLayer
                    spec={{
                      key: `inner-${focusedMain}`,
                      rx: INNER.rx,
                      ry: INNER.ry,
                      sectors: subSectorsShown,
                      paths: subPathsShown,
                      chips: subChipsShown,
                      geom: INNER,
                      z: innerZ,
                      opacity: innerOp,
                      entranceDelay: 0.12,
                      tone: "sub",
                    }}
                    active={active}
                    openIds={openIds}
                    hovered={hovered}
                    onHover={handleHover}
                    onNavigate={onNavigate}
                    reduce={!!reduce}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* nucleo: posizione attuale + assistente vocale */}
            <motion.div
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
              style={{ z: coreZ, opacity: coreOp }}
            >
              <motion.div
                className="pointer-events-auto flex flex-col items-center"
                initial={reduce ? false : { scale: 0.82, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.26, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              >
                {!dimmed && !focusedMain ? (
                  <CoreSummary onNavigate={onNavigate} onOpenPalette={onOpenPalette} onQuickPair={onQuickPair} />
                ) : (
                  <span
                    className={cn(
                      "jv-label rounded-full border px-3 py-1 backdrop-blur-sm transition-colors duration-300",
                      dimmed
                        ? "border-[var(--jv-border)] bg-[color-mix(in_oklab,var(--jv-surface)_60%,transparent)] opacity-60"
                        : "border-[var(--jv-cobalt)]/40 bg-[color-mix(in_oklab,var(--jv-surface)_72%,transparent)] text-[var(--jv-ink)]",
                    )}
                  >
                    {dimmed
                      ? "Esc per tornare alle 4 aree"
                      : focusedMain
                        ? `${NAV_TREE.find((s) => s.id === focusedMain)?.label ?? ""}, riclicca per tornare alle 4 aree`
                        : "Nucleo · posizione attuale"}
                  </span>
                )}
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* ── HUD informativo (sopra la scena, non 3D) ─────────────────── */}

      {/* saluto + contesto, alto-sinistra */}
      <motion.div
        className="pointer-events-none absolute left-16 top-4 z-20 max-w-[210px] sm:max-w-none md:left-6 md:top-5"
        animate={{ opacity: dimmed ? 0 : 1 }}
        transition={{ duration: 0.4 }}
      >
        <p className="font-display text-[clamp(1.05rem,2vw,1.35rem)] font-bold leading-tight text-[var(--jv-ink)]">
          {today ? greeting(today) : "Buongiorno"}, Luca
        </p>
        <p className="jv-label mt-1 hidden sm:block">
          {today ? `${fmtWeekday(today)} ${fmtDate(today)}` : ""}
        </p>
      </motion.div>


    </div>
  );
}
