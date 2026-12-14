# Tema Soft (neumorphic)

Descrizione completa del tema «Soft» dell'interfaccia Braggio Destro, così che un'altra UI possa usarlo per ogni elemento grafico. Fonte: `src/app/globals.css`, blocco `.neu` (righe 617 e seguenti), e `src/components/jarvis/chat/theme.tsx`.

## 1. Idea

Tutto è rilievo della stessa superficie grigio perla. Niente bordi visibili: la separazione tra gli elementi la fanno le ombre, una chiara sopra e una scura sotto. Un solo colore d'accento, il bordeaux. Il rilievo esce dalla superficie (elementi rialzati); l'incavo è per ciò che si scrive o si seleziona.

## 2. Colori (token)

Definiti su `.neu` (la classe va sull'elemento radice dell'app e su `<html>`).

| Token | Valore | Uso |
|---|---|---|
| `--neu-base` | `#ecedf1` | Superficie unica: sfondo, carte, pulsanti, barre |
| `--neu-light` | `#ffffff` | Luce da in alto a sinistra (solo nelle ombre) |
| `--neu-dark` | `#b4b8c6` | Ombra da in basso a destra (solo nelle ombre) |
| `--neu-ink` | `#2f3138` | Testo principale (`--jv-ink`) |
| `--neu-accent` | `#7a0f1a` | Bordeaux: unico accento (attivo, selezione, focus, azione primaria) |
| `--neu-accent-soft` | bordeaux al 10% | Sfondo leggero di accento |
| `--jv-text-dim` | `#4a4c54` | Testo secondario |
| `--jv-text-faint` | `#62646c` | Testo tenue, segnaposto |
| `--jv-inset` | `#e6e8ee` | Fondo di campi e zone incassate |
| `--jv-amber` | `#b4561d` | Allerta (ambra scurita per la superficie) |
| `--jv-amber-ink` | `#9a4513` | Testo di allerta |

Gli alias `--jv-cobalt`, `--jv-signal` puntano al bordeaux: i componenti che parlano di «cobalto» in questo tema diventano bordeaux senza modifiche.

## 3. Ombre (il cuore del tema)

Due ombre sono sufficienti per tutto. Le altre sono varianti di dimensione.

| Token | Valore | Uso |
|---|---|---|
| `--neu-raise` | `8px 8px 18px dark, -8px -8px 18px light` | Pannelli grandi (`jv-panel`), menu, dialog, finestre |
| `--neu-raise-sm` | `4px 4px 9px dark, -4px -4px 9px light` | Pulsanti, schede, badge a riposo, tooltip |
| `--neu-sink` | `inset 5px 5px 11px dark, inset -5px -5px 11px light` | Campi di testo, composer, zone incassate |
| `--neu-sink-sm` | `inset 2px 2px 5px dark, inset -2px -2px 5px light` | Stato premuto/attivo, barre di avanzamento, schede attive |

Regola per gli stati:
- **A riposo:** rilievo (`raise-sm`).
- **Hover:** solo il colore del testo o dell'icona passa a bordeaux.
- **Premuto o attivo:** incavo (`sink-sm`), scala 0.98, testo bordeaux.
- **Disabilitato:** opacità 45%, nessuna ombra.

## 4. Forma, tipografia, movimento

- **Raggi:** `0.5rem` base; messaggi e finestre `1.1rem`; pulsanti e schede a pillola (`rounded-full`).
- **Font:** Montserrat per tutto il tema (`--font-montserrat`, fallback Inter). Peso 600 per titoli e pulsanti attivi. `letter-spacing: 0`. I numeri (`.jv-num`) restano in Montserrat, non in monospace.
- **Movimento:** transizioni di 0.18 s su ombra, colore e scala. Le animazioni più ampie (sfere, marchio) usano Anime.js e vanno disattivate con `prefers-reduced-motion`.
- **Selezione testo:** bordeaux al 22%.
- **Barra di scorrimento:** pollice `--neu-dark`, binario trasparente.

## 5. Mappa dei componenti

Il tema agisce con classi o con gli attributi `data-slot` di shadcn. Un componente nuovo prende il tema in automatico se usa uno di questi:

| Elemento | Come si ottiene il tema |
|---|---|
| Sfondo pagina | `html.neu` e `.neu` su radice |
| Pannello grande | classe `.jv-panel` (rilievo `raise`) |
| Carta | classe `.neu-raised` (rilievo piccolo) |
| Zona incassata | classe `.neu-inset` |
| Barra laterale | classe `.neu-side` (rilievo laterale a destra, ombra `8px 0 18px -6px`) |
| Finestra mobile | classe `.neu-window` (rilievo grande; l'intestazione ha ombra sotto) |
| Pulsante | `data-slot="button"` (rilievo piccolo, si incassa quando premuto) |
| Pulsante primario | classe `.jv-btn-primary` (testo bordeaux, rilievo) |
| Campi di testo | `textarea`, `input` (testo `--jv-ink`, segnaposto tenue) |
| Composer (barra di scrittura) | `.neu-inset` con sfondo trasparente per il contenuto |
| Schede | `data-slot="tabs-list"` incassata; `tabs-trigger` rialzata; attiva incassata e bordeaux |
| Badge | `data-slot="badge"` incassato |
| Menu, popover, dialog, palette | `dropdown-menu-content`, `popover-content`, `dialog-content`, `alert-dialog-content`, `[cmdk-root]`: rilievo grande |
| Voce di menu attiva o selezionata | `dropdown-menu-item:focus`, `[cmdk-item][data-selected]`: incavo bordeaux |
| Tooltip | `tooltip-content`, rilievo piccolo, senza freccia |
| Barra di avanzamento | `data-slot="progress"` incassata |
| Filetto superiore (striscia) | `.jv-stripe`: gradiente chiaro e grigio scuro, opacità 0.9 |
| Indicatore di voce attiva | `.jv-stripe-v`: barra verticale bordeaux di 3 px |
| Messaggio (domanda) | `.neu-msg` + `.neu-msg-user`: bordo destro bordeaux di 3 px, peso 600 |
| Messaggio (risposta) | `.neu-msg`: rilievo grande |
| Etichetta piccola (`jv-label`) | peso 600 |
| Focus da tastiera | contorno di 2 px bordeaux al 60%, offset 2 px |

## 6. Regole di separazione

- **Niente bordi colorati.** In questo tema `border-color` è trasparente su header, aside, `border-b`, `border-t`, `border-r`. La separazione è il rilievo.
- **Niente linee divisorie.** Dove serve una pausa, usa spazio o un cambio di rilievo.
- **Una sola ombra per livello.** Elemento base: `raise-sm`. Contenitore: `raise`. Campo: `sink`.
- **Un solo accento.** Il bordeaux si usa per: voce attiva, azione primaria, selezione, focus, domanda dell'utente. Niente secondo colore vivo.

## 7. Istruzioni per riusarlo in un'altra UI

1. Copia il blocco `.neu` e le regole che seguono, cioè tutto da `.neu {` a `.neu .jv-label` in `src/app/globals.css`.
2. Dai alla radice dell'app la classe `neu` e metti `neu` su `<html>` (sfondo `html.neu { background: var(--neu-base) }`).
3. Carica Montserrat (e Inter come riserva) con `next/font/google` o equivalente, con `font-family` del tema.
4. Per ogni elemento nuovo, scegli uno dei ruoli della tabella al punto 5 invece di scrivere ombre a mano. Le ombre si scrivono solo nei token `--neu-*`.
5. Usa il bordeaux solo come accento: nessun colore di marca aggiuntivo.
6. Verifica a 375 px e a 1280 px, poi con `prefers-reduced-motion`.

## 8. Limiti noti (da tenere presenti)

- Il rilievo basso su `#ecedf1` lascia poco contrasto ai bordi dei campi: per i campi, il tema si affida all'incavo, non al contorno. Il contrasto del testo non è stato misurato con uno strumento: se serve un requisito formale (WCAG AA), va verificato.
- Le ombre pesanti non reggono bene su sfondi diversi dal grigio perla: il tema va usato su una sola superficie.
- La versione mobile della barra laterale è una riga di schede, non un pannello con rilievo.
- Il tema è la variante «Soft» della chat; la home a mappa (`/mappa`) la usa solo dove il tema è applicato.
