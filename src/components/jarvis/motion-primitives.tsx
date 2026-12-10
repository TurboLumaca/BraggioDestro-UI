"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from "motion/react";
import { useEffect } from "react";

/* ── Varianti di entrata a stagger (giro d'onore iniziale della home) ── */

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.08 },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

/* ── Righe di elenco: entrata a cascata, uscita rapida, riordino fluido ─
   Con il filtro dei perimetri le righe escono e le altre scorrono al loro
   posto invece di scomparire di colpo. Va usato dentro <AnimatePresence
   mode="popLayout"> con la <ul> in position: relative. */

const LIST_EASE = [0.22, 1, 0.36, 1] as const;

export function listItemMotion(index: number, from: "x" | "y" = "x") {
  const delay = 0.12 + index * 0.07;
  /* Niente `layout`: dentro una finestra che si sposta o si ridimensiona,
     Motion leggerebbe lo spostamento della finestra come uno spostamento
     della riga e la inseguirebbe con un'animazione (righe che scivolano). */
  return {
    initial: from === "x" ? { opacity: 0, x: 12 } : { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      ...(from === "x" ? { x: 0 } : { y: 0 }),
      transition: { delay, duration: 0.42, ease: LIST_EASE },
    },
    exit: { opacity: 0, scale: 0.97, transition: { duration: 0.18 } },
  };
}

/* ── Contatore numerico con easing (doppia cornice, KPI, ring) ──────── */

export function AnimatedNumber({
  value,
  format,
  className,
  delay = 0,
  duration = 1.5,
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
  delay?: number;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => (format ? format(v) : Math.round(v).toString()));

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => controls.stop();
  }, [value, reduce, mv, delay, duration]);

  return <motion.span className={className}>{text}</motion.span>;
}

/* ── Effetto "macchina da scrivere" per le risposte dell'assistente ─── */

