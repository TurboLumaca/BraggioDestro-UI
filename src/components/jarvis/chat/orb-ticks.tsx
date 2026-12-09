"use client";

import { animate, stagger } from "animejs";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/*
  Corona di tacche attorno a una sfera, come la scala di un quadrante.
  Anime.js disegna la corona una tacca dopo l'altra quando la sfera compare
  (coreografia sull'SVG); Motion si occupa del resto della sfera.
  Con prefers-reduced-motion le tacche sono già al loro posto.
*/
const COUNT = 36;

export function OrbTicks({ size, className }: { size: number; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || reduce) return;
    const ticks = root.querySelectorAll("line");
    const anim = animate(ticks, {
      opacity: [0, 0.8],
      duration: 380,
      delay: stagger(16, { start: 140 }),
      ease: "outQuad",
    });
    return () => {
      anim.revert();
    };
  }, [reduce]);

  const r = size / 2;
  return (
    <svg
      ref={ref}
      aria-hidden
      viewBox={`${-r} ${-r} ${size} ${size}`}
      width={size}
      height={size}
      className={className}
    >
      {Array.from({ length: COUNT }, (_, i) => {
        const major = i % 3 === 0;
        const a = (i / COUNT) * Math.PI * 2;
        const outer = r - 1;
        const inner = outer - (major ? 4.5 : 2.5);
        return (
          <line
            key={i}
            x1={Math.sin(a) * inner}
            y1={-Math.cos(a) * inner}
            x2={Math.sin(a) * outer}
            y2={-Math.cos(a) * outer}
            stroke={major ? "var(--luce-metal-hi, var(--jv-steel))" : "var(--luce-metal, var(--jv-chrome))"}
            strokeWidth={major ? 1.4 : 1}
            strokeLinecap="round"
            opacity={reduce ? 0.8 : 0}
          />
        );
      })}
    </svg>
  );
}
