"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

/*
  Temi della chat. Mustang è il blu e bianco di base, Mustang scuro lo
  inverte (fondo blu notte, azzurro come accento), Luce è il nero con
  alluminio ispirato alla Ferrari, Soft è il neumorphic chiaro (grigio
  perla e bordeaux), Vampire è la sua variante neumorphic scura (antracite
  e cremisi). La scelta resta nel browser.
  Vale per la chat e per la mappa.
*/
export type ThemeId = "mustang" | "mustang-dark" | "luce" | "neu" | "vampire";

export const THEMES: { id: ThemeId; label: string; hint: string; swatch: [string, string, string] }[] = [
  { id: "mustang", label: "Mustang", hint: "Bianco artico e cobalto", swatch: ["#f8fafc", "#0b3b8c", "#1d5cd6"] },
  { id: "mustang-dark", label: "Mustang scuro", hint: "Blu notte e azzurro", swatch: ["#07142e", "#4d8dff", "#9bbcff"] },
  { id: "luce", label: "Ferrari Luce", hint: "Nero, alluminio, giallo di scrittura", swatch: ["#0c0d10", "#c6cacf", "#e9b824"] },
  { id: "neu", label: "Soft", hint: "Neumorphic, grigio perla e bordeaux", swatch: ["#ecedf1", "#ffffff", "#7a0f1a"] },
  { id: "vampire", label: "Vampire", hint: "Neumorphic scuro, antracite e cremisi", swatch: ["#1b1d21", "#2c3038", "#c94050"] },
];

/* Classe messa sull'elemento html e sulla pagina. Mustang chiaro è il tema di base, senza classe. */
export const THEME_CLASS: Record<ThemeId, string> = {
  mustang: "",
  "mustang-dark": "mustang-dark",
  luce: "luce",
  neu: "neu",
  vampire: "vampire",
};

const KEY = "jarvis-theme";
const DEFAULT_THEME: ThemeId = "neu";
const isTheme = (v: unknown): v is ThemeId => typeof v === "string" && v in THEME_CLASS;

/*
  Script che gira prima del primo disegno: mette la classe del tema salvato
  su <html>, così la pagina non lampeggia nel tema sbagliato.
*/
export const THEME_INIT_SCRIPT = `try{var c=${JSON.stringify(THEME_CLASS)},t=localStorage.getItem(${JSON.stringify(KEY)})||${JSON.stringify(DEFAULT_THEME)};if(t&&c[t])document.documentElement.classList.add(c[t])}catch(e){}`;

/* Archivio esterno a React: il tema è nel browser, non nello stato di un componente. */
const listeners = new Set<() => void>();
function readTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(KEY);
    return isTheme(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}
let current: ThemeId | null = null;
const getSnapshot = (): ThemeId => (current ??= readTheme());
const getServerSnapshot = (): ThemeId => DEFAULT_THEME;
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    current = readTheme();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

interface ThemeCtx {
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
}

const Ctx = createContext<ThemeCtx>({ theme: DEFAULT_THEME, setTheme: () => {} });

export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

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
    current = t;
    try {
      window.localStorage.setItem(KEY, t);
    } catch {
      /* Archivio non disponibile: il tema vale per questa visita. */
    }
    listeners.forEach((l) => l());
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
