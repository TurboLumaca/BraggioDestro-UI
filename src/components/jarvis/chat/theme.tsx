"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/*
  Temi della chat. Mustang è il blu e bianco di base, Mustang scuro lo
  inverte (fondo blu notte, azzurro come accento), Luce è il nero con
  alluminio ispirato alla Ferrari, Soft è il neumorphic: tutto è rilievo
  della stessa superficie grigio perla. La scelta resta nel browser.
*/
export type ThemeId = "mustang" | "mustang-dark" | "luce" | "neu";

export const THEMES: { id: ThemeId; label: string; hint: string; swatch: [string, string, string] }[] = [
  { id: "mustang", label: "Mustang", hint: "Bianco artico e cobalto", swatch: ["#f8fafc", "#0b3b8c", "#1d5cd6"] },
  { id: "mustang-dark", label: "Mustang scuro", hint: "Blu notte e azzurro", swatch: ["#07142e", "#4d8dff", "#9bbcff"] },
  { id: "luce", label: "Ferrari Luce", hint: "Nero, alluminio, giallo di scrittura", swatch: ["#0c0d10", "#c6cacf", "#e9b824"] },
  { id: "neu", label: "Soft", hint: "Neumorphic, grigio perla e bordeaux", swatch: ["#ecedf1", "#ffffff", "#7a0f1a"] },
];

/* Classe messa sull'elemento html e sulla chat. Mustang chiaro è il tema di base, senza classe. */
export const THEME_CLASS: Record<ThemeId, string> = {
  mustang: "",
  "mustang-dark": "mustang-dark",
  luce: "luce",
  neu: "neu",
};

const KEY = "jarvis-theme";

interface ThemeCtx {
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
}

const Ctx = createContext<ThemeCtx>({ theme: "mustang", setTheme: () => {} });

export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>("mustang");

  /* Il tema salvato si legge dopo il primo rendering, per non sfasare l'HTML del server. */
  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "mustang" || saved === "mustang-dark" || saved === "luce" || saved === "neu") setThemeState(saved);
  }, []);

  /* Anche i pannelli che Radix porta fuori dall'albero (ricerca, tooltip) seguono il tema. */
  useEffect(() => {
    const root = document.documentElement;
    for (const c of Object.values(THEME_CLASS)) if (c) root.classList.remove(c);
    const cls = THEME_CLASS[theme];
    if (cls) root.classList.add(cls);
    return () => {
      if (cls) root.classList.remove(cls);
    };
  }, [theme]);

  const setTheme = useCallback((t: ThemeId) => {
    setThemeState(t);
    try {
      window.localStorage.setItem(KEY, t);
    } catch {
      /* Archivio non disponibile: il tema vale per questa visita. */
    }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
