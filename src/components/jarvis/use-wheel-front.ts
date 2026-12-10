"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/*
  ── Ruota in primo piano: tenere premuto Option (⌥) ─────────────────────
  Il tasto è Option (Alt) su ogni piattaforma. Finché è premuto la ruota
  passa davanti alle finestre; al rilascio tutto torna com'era. Nessun
  legame con hover o scorrimento del puntatore.

  Casi limite gestiti:
  · key repeat: la pressione viene registrata una volta sola;
  · keyup perso (cambio finestra/tab, Cmd+Tab): blur della
    finestra e visibilitychange azzerano lo stato; in più ogni evento di
    tastiera o puntatore porta con sé lo stato reale del modificatore
    (altKey) e se non coincide con quello creduto si
    riallinea da solo;
  · scorciatoie (Option+lettera): un tasto "normale" premuto mentre
    il modificatore è giù lo trasforma in una scorciatoia, non in un
    "sbircio": la ruota non si attiva (o rientra) fino al rilascio. Per
    questo l'attivazione ha un breve ritardo (HOLD_MS): un accordo rapido
    come Option+E non fa lampeggiare nulla, nemmeno dentro un input. Restano
    tasti di navigazione (Tab, frecce, Invio, Spazio, Esc), che non
    contano come scorciatoia;
  · palette/menu mobile aperti (`suspended`): la ruota non resta davanti;
  · click con Option premuto: non vengono toccati, la navigazione sui settori
    funziona come sempre.
*/

const HOLD_MS = 110;

/* Tasti che modificano o non producono una scorciatoia: non annullano l'attesa. */
const MODIFIER_KEYS = new Set(["Meta", "Control", "Shift", "Alt", "AltGraph", "CapsLock", "Fn", "FnLock", "OS", "Hyper", "Super"]);
/* Tasti di navigazione/attivazione: usabili con il modificatore giù senza uscire dalla modalità. */
const NAV_KEYS = new Set(["Tab", "Enter", " ", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const noopSubscribe = () => () => {};
const getIsApple = () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

/* true su Mac/iOS (il tasto si chiama Option ⌥), false altrove (Alt). Stabile in hydration. */
export function useIsApplePlatform() {
  return useSyncExternalStore(noopSubscribe, getIsApple, () => true);
}

export function useWheelFront({ enabled, suspended = false }: { enabled: boolean; suspended?: boolean }) {
  const isApple = useIsApplePlatform();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const modKey = "Alt";
    const modOn = (e: KeyboardEvent | PointerEvent) => e.altKey;

    let down = false; /* modificatore creduto premuto */
    let chord = false; /* usato come scorciatoia: niente ruota fino al rilascio */
    let timer: ReturnType<typeof setTimeout> | null = null;

    const clearTimer = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };
    const release = () => {
      down = false;
      chord = false;
      clearTimer();
      setHeld(false);
    };
    const press = (asChord: boolean) => {
      if (down) return;
      down = true;
      chord = asChord;
      if (asChord) return;
      timer = setTimeout(() => {
        timer = null;
        if (down && !chord) setHeld(true);
      }, HOLD_MS);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === modKey) {
        press(false); /* e.repeat: down è già true, nessun effetto */
        return;
      }
      if (!modOn(e)) {
        if (down) release();
        return;
      }
      if (MODIFIER_KEYS.has(e.key)) return;
      /* modificatore già giù ma mai visto (es. focus tornato con Option premuto) */
      press(true);
      if (NAV_KEYS.has(e.key)) return;
      chord = true;
      clearTimer();
      setHeld(false);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      /* con due Option (sinistro+destro) il rilascio di uno solo non basta */
      if (!modOn(e)) release();
    };
    /* Riallineamento: eventi puntatore e tastiera portano lo stato reale. */
    const onPointer = (e: PointerEvent) => {
      const on = modOn(e);
      if (down && !on) release();
      else if (!down && on) press(false);
    };
    const reset = () => release();
    const onVisibility = () => {
      if (document.visibilityState !== "visible") release();
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("pointermove", onPointer, { capture: true, passive: true });
    window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("pointermove", onPointer, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimer();
      setHeld(false);
    };
  }, [isApple]);

  return { front: held && enabled && !suspended, isApple };
}
