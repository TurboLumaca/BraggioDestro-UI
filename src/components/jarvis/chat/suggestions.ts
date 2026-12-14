import type { Area } from "@/lib/jarvis/chat/types";

/* Richieste che la versione attuale sa eseguire, per area. */
export const SUGGESTIONS: Partial<Record<Area, string[]>> = {
  soldi: [
    "Com'è messa la fattura per lo Studio Russo?",
    "Quali F24 scadono il 16 dicembre?",
    "Quanto margine libero reale ho sui 4 perimetri?",
  ],
  collaboratori: [
    "Prenotami una postazione in sala rossa dalle 9 alle 11:30",
    "Prenota la stanzetta grigia domani dalle 14 alle 16",
    "Prepara la giornata di domani",
    "Organizza la riunione di domani con lo Studio Russo",
  ],
  riunioni: [
    "Organizza la riunione di domani con lo Studio Russo",
    "Prepara la riunione di domani con Antonio Colucci",
    "Metti come nota per la riunione delle 10 con Antonio Colucci che dobbiamo rivedere il budget",
    "Aggiungi una nota alla riunione con Elena Bartoloni: portare i dati del monitor",
  ],
  progetti: [
    "Qual è lo stato del rilascio Monitor Braggio 2.0?",
    "Quali verifiche restano aperte con Elena Bartoloni?",
  ],
};
