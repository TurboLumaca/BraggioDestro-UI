import { create } from "zustand";

/*
  F24 segnati come pagati durante la sessione. Sta fuori dal componente così
  lo storico resta anche chiudendo e riaprendo la finestra del Fisco; si
  azzera ricaricando la pagina (mockup, nessun salvataggio).
*/

interface F24Store {
  /** id F24 → data di pagamento GG/MM/AAAA. */
  paid: Record<string, string>;
  pay: (id: string, date: string) => void;
  undo: (id: string) => void;
}

export const useF24Store = create<F24Store>((set) => ({
  paid: {},
  pay: (id, date) => set((s) => ({ paid: { ...s.paid, [id]: date } })),
  undo: (id) =>
    set((s) => {
      const paid = { ...s.paid };
      delete paid[id];
      return { paid };
    }),
}));
