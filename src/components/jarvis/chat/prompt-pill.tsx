"use client";

import type { ReactNode } from "react";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";
import { useTheme } from "./theme";

/*
  Pillola della barra di scrittura con la luce a LED intorno al bordo. Sta
  sempre accesa, in ogni tema e in ogni schermata (chat e mappa); mentre
  Braggio Destro lavora gira più veloce e più forte. Sui temi chiari la luce ha più
  intensità, perché sul fondo bianco si perderebbe.
*/
const LED: [string, string, string, string] = ["#5eead4", "#46baec", "#e633a4", "#f59e0b"];

export function PromptPill({ pending = false, children }: { pending?: boolean; children: ReactNode }) {
  const { theme } = useTheme();
  const light = theme === "mustang" || theme === "neu";
  return (
    <ComposerLoader
      active
      colors={LED}
      arc={pending ? 260 : 200}
      taper={0.5}
      speed={pending ? 2.4 : 5.5}
      intensity={light ? (pending ? 1 : 0.9) : pending ? 0.95 : 0.6}
      bloom={pending ? 20 : 15}
      bloomStrength={light ? (pending ? 0.55 : 0.42) : pending ? 0.42 : 0.28}
      line={light ? 3 : 2.5}
    >
      {children}
    </ComposerLoader>
  );
}
