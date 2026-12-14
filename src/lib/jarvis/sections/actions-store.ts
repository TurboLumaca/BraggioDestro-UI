import { create } from "zustand";

/*
  Le azioni fatte nelle sezioni della mappa (F24 versati, nota spese,
  rimborsi, polizze, compenso amministratore). Stanno in un solo store fuori
  dai componenti: così chiudendo e riaprendo una finestra lo stato resta, e i
  riepiloghi (Soldi, Liquidità) leggono gli stessi dati delle schermate dove
  si agisce. Si azzera ricaricando la pagina (mockup, nessun salvataggio).
*/

export type NotaStep = 0 | 1 | 2;

interface SectionActions {
  /** id F24 → data di pagamento GG/MM/AAAA. */
  paidF24: Record<string, string>;
  payF24: (id: string, date: string) => void;
  undoF24: (id: string) => void;
  /** Nota spese del mese: 0 da approvare, 1 da liquidare, 2 liquidata. */
  notaStep: NotaStep;
  setNotaStep: (step: NotaStep) => void;
  /** Richieste dei collaboratori rimborsate in questa sessione. */
  paidClaims: ReadonlySet<string>;
  payClaim: (id: string) => void;
  /** Polizze segnate come rinnovate. */
  renewedPolicies: ReadonlySet<string>;
  renewPolicy: (id: string) => void;
  adminPaid: boolean;
  setAdminPaid: (paid: boolean) => void;
}

export const useSectionActions = create<SectionActions>((set) => ({
  paidF24: {},
  payF24: (id, date) => set((s) => ({ paidF24: { ...s.paidF24, [id]: date } })),
  undoF24: (id) =>
    set((s) => {
      const paidF24 = { ...s.paidF24 };
      delete paidF24[id];
      return { paidF24 };
    }),
  notaStep: 0,
  setNotaStep: (notaStep) => set({ notaStep }),
  paidClaims: new Set(),
  payClaim: (id) => set((s) => ({ paidClaims: new Set(s.paidClaims).add(id) })),
  renewedPolicies: new Set(),
  renewPolicy: (id) => set((s) => ({ renewedPolicies: new Set(s.renewedPolicies).add(id) })),
  adminPaid: false,
  setAdminPaid: (adminPaid) => set({ adminPaid }),
}));
