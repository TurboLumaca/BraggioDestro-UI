"use client";

import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

/* Spessore dell'oggetto: lastre sovrapposte dietro la faccia, in px di profondità. */
const SLABS = [2, 4, 6, 8, 10];

export interface Floating3DProps {
  children: React.ReactNode;
  /** Sfasa il movimento tra una bolla e l'altra. */
  seed?: number;
  /** 1 = ampiezza piena, valori minori per le versioni piccole. */
  amplitude?: number;
  className?: string;
}

/*
  Rende una card un oggetto solido che galleggia: oscilla piano a destra e
  a sinistra come se un dito la facesse girare, si alza e si abbassa di
  qualche pixel. Con il mouse sopra la segue come un indice che la orienta.
  Solo trasformazioni (rotateY, rotateX, y), con la scena sospesa quando la
  bolla è fuori vista. Con prefers-reduced-motion resta ferma.
*/
export function Floating3D({ children, seed = 0, amplitude = 1, className }: Floating3DProps) {
  const reduce = useReducedMotion();
  const hostRef = useRef<HTMLDivElement>(null);
  const inView = useInView(hostRef, { margin: "120px" });

  const yaw = useMotionValue(0);
  const pitch = useMotionValue(0);
  const lift = useMotionValue(0);

  /* Mouse: posizione normalizzata (-1..1) con molla, e peso del controllo manuale. */
  const px = useSpring(0, { stiffness: 120, damping: 18 });
  const py = useSpring(0, { stiffness: 120, damping: 18 });
  const hover = useMotionValue(0);

  useAnimationFrame((t) => {
    if (reduce || !inView) return;
    const s = t / 1000;
    const k = amplitude;
    /* Pendolo lento: circa 10 secondi per un'andata e ritorno. */
    const autoYaw = Math.sin(s * 0.62 + seed * 1.9) * 9 * k;
    const autoPitch = Math.sin(s * 0.48 + seed * 1.3) * 2 * k;
    const h = hover.get();
    yaw.set(autoYaw * (1 - h) + px.get() * 16 * k * h);
    pitch.set(autoPitch * (1 - h) + -py.get() * 8 * k * h);
    lift.set(Math.sin(s * 1.15 + seed * 2.3) * -3.5 * k - 3.5 * k);
  });

  const sheenX = useTransform(yaw, [-16, 16], ["-70%", "70%"]);
  const sheenOpacity = useTransform(yaw, (v) => 0.12 + Math.min(Math.abs(v) / 16, 1) * 0.4);
  const shadowScale = useTransform(lift, [-7, 0], [0.84, 1]);
  const shadowOpacity = useTransform(lift, [-7, 0], [0.16, 0.26]);

  return (
    <div
      ref={hostRef}
      className={cn("relative pb-4", className)}
      style={{ perspective: 900 }}
      onPointerEnter={(e) => {
        if (reduce || e.pointerType === "touch") return;
        animate(hover, 1, { type: "spring", stiffness: 140, damping: 20 });
      }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType === "touch") return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set(((e.clientX - r.left) / r.width) * 2 - 1);
        py.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onPointerLeave={() => {
        animate(hover, 0, { type: "spring", stiffness: 60, damping: 18 });
        px.set(0);
        py.set(0);
      }}
    >
      <motion.div
        className="relative will-change-transform"
        style={{ rotateY: yaw, rotateX: pitch, y: lift, transformStyle: "preserve-3d" }}
      >
        {SLABS.map((z, i) => (
          <span
            key={z}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--jv-steel)]/50"
            style={{
              transform: `translateZ(${-z}px)`,
              background: `color-mix(in oklab, var(--jv-cobalt) ${30 - i * 5}%, var(--jv-chrome))`,
            }}
          />
        ))}
        <div className="relative" style={{ transformStyle: "preserve-3d" }}>
          {children}
          {/* Riflesso che scorre sulla faccia mentre ruota */}
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <motion.span
              className="absolute inset-y-0 -left-1/4 w-1/2"
              style={{
                x: sheenX,
                opacity: sheenOpacity,
                background:
                  "linear-gradient(100deg, transparent 0%, color-mix(in oklab, white 85%, transparent) 50%, transparent 100%)",
              }}
            />
          </span>
        </div>
      </motion.div>
      {/* Ombra a terra: si stringe quando la bolla sale */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-x-[12%] bottom-0.5 h-2.5 rounded-full bg-[var(--jv-ink)] blur-md"
        style={{ scale: shadowScale, opacity: shadowOpacity }}
      />
    </div>
  );
}
