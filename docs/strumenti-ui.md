# Strumenti per l'interfaccia di Jarvis

Documento autosufficiente: descrive ogni libreria e ogni regola usate per migliorare la UI, con versione, scopo, come si usa e che cosa fa. Va letto prima di scrivere componenti. Interfaccia e testi in italiano.

## 0. Stack reale (dal `package.json`)

| Strumento | Versione nel progetto | Ruolo |
|---|---|---|
| Next.js | 16.1.x (App Router) | Framework. Prima di scrivere codice leggi la doc in `node_modules/next/dist/docs/`: le API possono differire da quelle che conosci. |
| React | 19 | Interfaccia |
| Tailwind CSS | 4 (`@tailwindcss/postcss`) | Stile. I colori passano da variabili CSS in `src/app/globals.css`. |
| shadcn/ui | stile `new-york`, base `neutral`, `cssVariables: true` | Componenti copiati nel progetto in `src/components/ui/` |
| Radix UI | pacchetti `@radix-ui/react-*` | Primitive accessibili sotto shadcn (tab, tooltip, dialog, menu, scroll area, toggle group…) |
| cmdk | 1.1.x | Palette comandi (`ui/command.tsx`) |
| Motion | `motion` 14.x (import da `motion/react`) | Animazioni legate allo stato React |
| Anime.js | `animejs` 5.x | Animazioni imperative su SVG e coreografie |
| Lucide | `lucide-react` 0.525 | Icone |
| Recharts / Bklit | recharts 2.15 + registry Bklit | Grafici. Bklit è copiato nel progetto in `src/components/charts/`. |
| Sonner, Vaul, Embla, react-resizable-panels | nelle dipendenze | Notifiche, cassetti, carosello, pannelli ridimensionabili |
| Font | Inter (corpo), Space Grotesk (titoli di tema), JetBrains Mono, Montserrat (tema Soft) | via `next/font/google` in `src/app/layout.tsx` |

Le dipendenze di terze parti installate ma non usate da questa UI (dnd-kit, next-auth, prisma, recharts, react-markdown ecc.) non vanno introdotte per abbellire: usa solo ciò che serve.

---

## 1. Design system "Shelby Performance White & Cobalt"

È un sistema di token, non un tema grafico generico. Tutti i valori vivono in `src/app/globals.css` (`:root`). Nei componenti non scrivere mai esadecimali: usa le variabili.

**Proporzioni:** circa 70% bianco artico, 15% cobalto, 12% carbon, 3% accenti tecnici.

| Ruolo | Valore | Variabile |
|---|---|---|
| Sfondo | `#F8FAFC` | `--jv-bg` |
| Carte | `#FFFFFF` | `--jv-surface` |
| Variazioni | `#E2E8F0` | `--jv-slate` |
| Cobalto profondo | `#0B3B8C` | `--jv-cobalt` |
| Cobalto elettrico | `#1D5CD6` | `--jv-cobalt-bright` |
| Cobalto midnight | `#051E4A` | `--jv-midnight` |
| Carbon (testo, struttura) | `#111317` | `--jv-ink` |
| Grafite | `#242830` | `--jv-graphite` |
| Argento (bordi, tacche, icone inattive) | `#94A3B8` / `#CBD5E1` | `--jv-steel` / `--jv-chrome` |
| Ambra (solo allerte e stato attivo) | `#F59E0B`, testo `#B45309` | `--jv-amber` / `--jv-amber-ink` |

**Regole:**
- Niente glassmorphism pesante, gradienti vistosi, neon.
- Il colore cobalto indica ciò che è importante, attivo o selezionato. L'ambra non è mai colore dominante e non è usata per icone decorative.
- Il testo secondario è grigio freddo (`--jv-text-dim`, `--jv-text-faint`).
- Ombre fredde e discrete, bordi sottili (`--jv-border`).

**Firma grafica "striscia Shelby":** due bande cobalto separate da un canale bianco, più un filetto. Classi: `.jv-stripe` (orizzontale, sotto la barra superiore), `.jv-stripe-v` (verticale, indicatore della voce attiva). Lo spessore si regola con la variabile `--u`. Usala con discrezione: un punto per schermata.

**Azioni primarie:** classe `.jv-btn-primary`.

**Radiale (se serve):** anelli cobalto metallici con filetti sui bordi, tacche argento, nucleo perla o azzurro ghiaccio, indicatore ambra solo per l'ascolto attivo.

**Tipografia:** geometrica e leggibile, titoli forti, numeri tabulari (`jv-num`).

**Nota sui temi:** il progetto ha anche i temi `mustang` (equivale allo Shelby), `mustang-dark`, `luce` (nero e alluminio) e `neu` (Soft, grigio perla e bordeaux). Ogni tema ridefinisce le stesse variabili; i componenti non devono sapere quale tema è attivo.

---

## 2. Movimento: Motion e Anime.js, con ruoli separati

### Motion (`motion/react`)
Usala per tutto ciò che dipende dallo stato React: presenza (entrata e uscita), layout, molle, gesti.
- Avvolgi l'app in `<MotionConfig reducedMotion="user">`: rispetta `prefers-reduced-motion` in automatico.
- Liste e pannelli che cambiano: `<AnimatePresence mode="popLayout">`.
- Transizione a molla standard del progetto: `{ type: "spring", stiffness: 380–420, damping: 34–38 }`.
- Indicatore che scorre tra voci: `layoutId` condiviso (es. voce attiva della barra laterale).
- Esempio: `<motion.span layoutId="area-active" transition={{ type: "spring", stiffness: 420, damping: 34 }} />`.

### Anime.js 5 (`animejs`)
Usala per coreografie imperative su SVG: disegno dei settori, luci che percorrono un tracciato, forma d'onda della voce, tacche di un anello.
- Tutto va in un file dedicato (nel progetto: `src/components/jarvis/anime-primitives.tsx` e `orb-ticks.tsx`).
- Ogni effetto deve pulire la sua animazione quando il componente si smonta (`revert` o `pause`), altrimenti restano animazioni fantasma.
- Controlla `prefers-reduced-motion` prima di partire.

### Regole comuni
- Movimento solo dove serve: una sequenza di ingresso orchestrata, risposte alle azioni dell'utente.
- Vietati: slide-up su ogni sezione, hover animato su ogni scheda, animazioni in loop senza significato.

---

## 3. Componenti: shadcn/ui + Radix come base, cmdk per la ricerca

**Come funziona shadcn qui:** i componenti sono file copiati in `src/components/ui/`, non una dipendenza chiusa. Si modificano alla fonte. Si aggiungono con `npx shadcn@latest add <nome>` (config in `components.json`, stile `new-york`, icone `lucide`).

**Componenti da usare, non rifare a mano:**
- `Tabs`: aree principali (sottolineatura o scheda attiva).
- `ToggleGroup` (tipo multiplo): filtri che si combinano.
- `Button`, `Badge` con varianti `cobalt`, `amber`, `neutral`.
- `Progress` con `indicatorClassName` per il colore.
- `ScrollArea`, `Avatar`, `Tooltip`, `Sheet`, `Dialog`, `AlertDialog`.

**Personalizzazione:** cambia varianti e token dentro il componente (cva), non ripetendo classi nei punti d'uso.

**Radix e accessibilità:** Radix gestisce focus, tastiera e ruoli ARIA. Non sostituirlo con `div` cliccabili. Il focus da tastiera deve restare visibile (`focus-visible:ring-2` con cobalto).

### cmdk (palette comandi)
Vive in `src/components/ui/command.tsx`. Come si usa:
- Apertura con Ctrl/Cmd+K.
- `Command.Input`, `Command.List`, `Command.Group` (con icona e titolo), `Command.Separator`, `Command.Item`.
- Piè di pagina con i tasti (es. Invio, Esc).
- **Filtro:** il fuzzy di default di cmdk dà falsi positivi. Il progetto usa un filtro per sottostringhe, senza distinguere maiuscole e accenti. Passalo con la prop `filter`.
- Parole chiave in una prop separata (`keywords`), non nel testo visibile.

### Testi di libreria in italiano
Ogni testo visibile o letto dagli screen reader va tradotto. Esempi: "Chiudi" (non "Close"), "Ricerca", "Nessun risultato". Nel progetto è già fatto per dialog e sheet (`<span className="sr-only">Chiudi</span>`).

---

## 4. Grafici: Bklit UI (registry shadcn)

Bklit non è una libreria da importare: sono componenti copiati dal registry `https://ui.bklit.com/r/{name}.json` tramite `npx shadcn@latest add @bklit/<nome>`. Nel progetto i sorgenti stanno in `src/components/charts/` (anelli, sparkline, grafici a linea, tooltip, animazioni dei dati).
- Il grafico ad anelli (`ring-chart.tsx`) è stato usato per la catena di liquidità: tre anelli annidati (posizione lorda, consolidata, reale).
- Prima di usarlo leggi `ring.tsx` e `ring-chart.tsx`: il componente richiede i dati già calcolati, non li calcola.
- Se un file di supporto manca (es. `local-point.ts`), copialo dalla stessa famiglia, non riscriverlo.

---

## 5. Icone

`lucide-react` 0.525. Import per nome (`import { Wallet } from "lucide-react"`). Dimensione tramite classe (`size-4`, `size-[18px]`). Le icone sono decorative o di stato: `aria-hidden` quando accompagnano un testo.

---

## 6. Regole di layout e di navigazione (dal lavoro fatto)

- **Barra laterale compatta:** a riposo solo icone (64 px), si apre a 256 px scorrendo al passaggio del mouse o con il focus da tastiera, e si richiude all'uscita. Un pulsante rotondo con puntina la tiene aperta e sposta il contenuto. Con la barra compatta, ogni voce ha un `Tooltip` a destra con l'etichetta.
- **Telefono:** la barra laterale diventa una riga di schede scorrevoli sotto l'intestazione (`md:hidden`), la barra laterale resta `hidden md:block`.
- **Una sola ricerca visibile**, al centro della barra superiore. Niente seconda lente d'ingrandimento sul lato.
- **Niente barra di stato in basso** e niente controlli decorativi (es. "Profondità").
- **Scheda attiva** sempre cobalto; la selezione ha un segno evidente ma sobrio (filetto o `jv-stripe-v`).
- **Nome di esempio dell'utente:** Luca Braggion, sigla LB.
- Responsive fino a 375 px, senza scorrimento orizzontale della pagina (eccetto la riga delle schede, che scorre da sola).

---

## 7. Regole di scrittura: skill "no-ai-slop"

Skill installata in `~/.claude/skills/no-ai-slop/SKILL.md`. Se la skill non è accessibile a chi scrive il codice, applica queste regole a mano. Hanno due modalità: **modifica** (riscrive una bozza mantenendo la voce) e **rilevazione** (indica i difetti senza riscrivere).

### Principi di modifica
- Mantieni la voce reale di chi scrive. Cambia il minimo necessario.
- Parti dal punto: togli il preambolo generico.
- Voce attiva, verbi concreti ("decide" invece di "prende la decisione").
- Concreto: nomi, numeri, date, meccanismi. Niente aggettivi vuoti.
- Test di trasferibilità: se una frase andrebbe bene per qualsiasi prodotto, è riempitivo. Eliminala o sostituiscila con un fatto.
- Non inventare fatti, numeri o fonti. Se manca un dato, chiedilo.

### Da eliminare (interfaccia)
- Parole bandite: delve, foster, leverage, utilize, facilitate, empower, streamline, robust, cutting-edge, paradigm shift, game changer, tapestry, realm, multifaceted, meticulous, paramount, transformative, elevate, embark, supercharge, harness, ever-evolving.
- Avverbi vuoti: just, literally, honestly, simply, actually, truly, fundamentally, importantly, crucially.
- Frasi di riempimento: "è importante notare", "in definitiva", "alla fine della giornata", "nel mondo di oggi".
- Contrasti binari: "non è X, è Y" (scrivi Y).
- Didascalie che spiegano il significato invece di mostrarlo: "questo è importante perché…".
- Chiusure riassuntive: "In conclusione", "Nel complesso".
- Trattini lunghi usati come ritmo (in testi brevi, nessuno).
- Emoji nei titoli, grassetto sparso a metà frase, elenchi puntati dove bastava una frase.

### Regole specifiche per l'interfaccia (dal lavoro su Jarvis)
- **Niente gergo da sviluppatore:** "cablata", "guida P1", "Azione registrata" non compaiono nell'interfaccia.
- **Pulsanti e messaggi dicono cosa succede:** "Salva modifiche", non "Invia".
- **Errori e stati vuoti spiegano come procedere**, non solo che qualcosa manca.
- **Niente istruzioni ovvie:** "Clicca un'area per aprire le sottocategorie…" va tolto.
- **Riferimenti di tracciabilità all'SRS** (RF-x.y.z) restano dove servono.
- **Etichette in minuscolo normale** (Inter), non in maiuscolo spaziato. Il maiuscolo si riserva ai termini tecnici brevi.
- **Meta separati da virgole** o in elementi distinti, non con puntini centrali ("A · B · C").

### Anti-slop visivo (dal lavoro su Jarvis)
- Niente eyebrow (piccola etichetta sopra ogni titolo).
- Niente numerazioni se il contenuto non è una sequenza.
- Niente tacche d'angolo, niente icone decorative accanto ai titoli, niente schede dentro schede.
- Struttura piatta: titolo sopra il contenuto, righe come blocchi tonali senza bordo, stati con `Badge`.
- Una sola occasione di audacia per schermata (la striscia Shelby); il resto resta quieto.

---

## 8. Skill "ui-professionale" (skill personale)

Non trovata nel disco in questa sessione: la sua logica è quella elencata sopra (sezioni 1–7). In sintesi: design system Shelby White & Cobalt, Motion + Anime.js, shadcn/ui + Radix + cmdk, testi senza slop. Se la skill viene ritrovata, questo documento resta la fonte completa.

## 9. Altre skill installate, non usate per questo lavoro

- `frontend-design` (plugin ufficiale Anthropic, `~/.claude/plugins/cache/claude-plugins-official/frontend-design/`): guida a scelte estetiche non da template. Utile, ma il progetto ha già un design system.
- `dataviz`: regole per grafici, colori categorici e sequenziali, palette neutra da sostituire con quella del brand. Da leggere prima di qualunque nuovo grafico.
- `artifact-design`: regole per pagine pubblicate come artefatti, non per l'app.

---

## 10. Controlli prima di chiudere una modifica

1. `npx tsc --noEmit` pulito sui file toccati. (Nel progetto gli unici errori sono in `examples/`, moduli `socket.io` mancanti: non riguardano l'app.)
2. `npx eslint` pulito sui file toccati.
3. Nessun errore in console nell'anteprima.
4. Controllare le schermate principali a 1280 px e a 375 px.
5. Verificare il focus da tastiera e il funzionamento con `prefers-reduced-motion`.
6. Riassumere: cosa è cambiato, cosa non è stato verificato, cosa resta aperto.
