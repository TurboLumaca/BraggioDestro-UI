"use client";

import { animate, stagger, svg } from "animejs";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/*
  Anime.js e Motion hanno ruoli separati in questa interfaccia:
  · Motion gestisce ciò che dipende dallo stato React (presenza, layout,
    molle, gesti, valori derivati).
  · Anime.js gestisce le coreografie imperative sull'SVG: tracciamento dei
    settori, corpi che percorrono l'ellisse, forma d'onda della voce.
  Entrambe le librerie si fermano con prefers-reduced-motion.
*/

/* ── Tracciamento dei settori: la banda si disegna lungo l'arco ──────── */

export function useDrawOnSectors(
  containerRef: React.RefObject<SVGElement | null>,
  { duration, delay = 0 }: { duration: number; delay?: number },
) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const root = containerRef.current;
    if (!root || reduce) return;
    const paths = root.querySelectorAll<SVGPathElement>("path.jv-arc");
    if (paths.length === 0) return;
    const anim = animate(svg.createDrawable(paths), {
      draw: ["0 0", "0 1"],
      ease: "inOutQuad",
      duration,
      delay: stagger(110, { start: delay }),
    });
    return () => {
      anim.revert();
    };
  }, [containerRef, duration, delay, reduce]);
}

/* ── Segnali che percorrono l'ellisse (una luce per ogni settore) ────── */

export function OrbitTravelers({
  d,
  count,
  duration,
  color,
  radius = 5,
}: {
  /** Tracciato chiuso dell'ellisse, nelle stesse coordinate del viewBox. */
  d: string;
  count: number;
  /** Durata di un giro completo, in millisecondi. */
  duration: number;
  color: string;
  radius?: number;
}) {
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const dotsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const path = pathRef.current;
    const group = dotsRef.current;
    if (!path || !group || reduce) return;
    const dots = Array.from(group.querySelectorAll<SVGCircleElement>("circle"));
    const runs = dots.map((dot, i) => {
      const { translateX, translateY } = svg.createMotionPath(path, i / count);
      return animate(dot, {
        translateX,
        translateY,
        ease: "linear",
        duration,
        loop: true,
      });
    });
    return () => {
      runs.forEach((r) => r.revert());
    };
  }, [count, duration, reduce, d]);

  if (reduce) return null;

  return (
    <g aria-hidden>
      <path ref={pathRef} d={d} fill="none" stroke="none" />
      <g ref={dotsRef}>
        {Array.from({ length: count }).map((_, i) => (
          <circle
            key={i}
            r={radius}
            cx={0}
            cy={0}
            fill={color}
            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
          />
        ))}
      </g>
    </g>
  );
}


