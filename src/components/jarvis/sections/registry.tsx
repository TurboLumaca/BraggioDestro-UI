import type { ComponentType } from "react";
import { ArchivioVideo } from "./archivio-video";
import { CostiFissi } from "./costi-fissi";
import { Fisco } from "./fisco";
import { Liquidita } from "./liquidita";
import { MonitorBraggio } from "./monitor-braggio";
import { Progetti } from "./progetti";
import { Rimborsi } from "./rimborsi";
import { Riunioni } from "./riunioni";
import { RiunioniFuture } from "./riunioni-future";
import { RiunioniNote } from "./riunioni-note";
import { Soldi } from "./soldi";
import { Collaboratori, Postazioni, Ufficio } from "./ufficio";
import type { SectionProps } from "./ui";

/*
  Registro delle schermate: id della mappa (NAV_TREE) → componente. Una
  schermata per ogni voce, ognuna nel suo file. `tagFilter` dice se la barra
  dei perimetri (LBC, Genio, P.IVA, Privato) ha senso per quella vista.
*/

export interface SectionEntry {
  Component: ComponentType<SectionProps>;
  tagFilter: boolean;
}

export const SECTIONS: Record<string, SectionEntry> = {
  /* Macro aree */
  soldi: { Component: Soldi, tagFilter: true },
  ufficio: { Component: Ufficio, tagFilter: true },
  riunioni: { Component: Riunioni, tagFilter: true },
  progetti: { Component: Progetti, tagFilter: true },
  /* Soldi */
  liquidita: { Component: Liquidita, tagFilter: true },
  fisco: { Component: Fisco, tagFilter: true },
  "costi-fissi": { Component: CostiFissi, tagFilter: true },
  rimborsi: { Component: Rimborsi, tagFilter: true },
  /* Ufficio e collaboratori */
  postazioni: { Component: Postazioni, tagFilter: true },
  collaboratori: { Component: Collaboratori, tagFilter: true },
  /* Riunioni */
  "riunioni-future": { Component: RiunioniFuture, tagFilter: true },
  "riunioni-note": { Component: RiunioniNote, tagFilter: true },
  "archivio-video": { Component: ArchivioVideo, tagFilter: false },
  /* Progetti */
  "monitor-braggio": { Component: MonitorBraggio, tagFilter: false },
};
