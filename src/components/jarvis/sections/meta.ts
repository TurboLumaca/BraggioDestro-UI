import { FolderKanban, type LucideIcon } from "lucide-react";
import { SECTION_ICONS, SUB_ICONS } from "@/components/jarvis/nav-icons";
import { NAV_PARENT_OF, NAV_TREE } from "@/lib/jarvis/data";

/*
  Titolo, gruppo e icona di ogni finestra di sezione. Titoli e icone vengono
  dallo stesso albero (NAV_TREE) e dalla stessa tabella di icone della barra
  laterale e della ruota: cambiano in un posto solo.
*/

export interface SectionMeta {
  label: string;
  /** Macro area di appartenenza; "Nucleo" per le macro aree stesse. */
  group: string;
  icon: LucideIcon;
  desc: string;
}

const DESC: Record<string, string> = {
  soldi: "Cassa, fisco, costi fissi e rimborsi: cosa c'è, cosa è già impegnato, cosa va fatto per primo.",
  ufficio: "Postazioni e aule di oggi, tutor e collaboratori, contatti di segreteria.",
  riunioni: "Agenda di oggi, note delle riunioni e registrazioni.",
  progetti: "I lavori in corso, con responsabile, avanzamento e prossima tappa.",
  liquidita: "Saldo, uscite certe a 30 giorni e margine libero reale, sempre insieme.",
  fisco: "F24, ritenute e scadenze: cosa va versato, quando e a che punto è.",
  "costi-fissi": "Affitti, polizze, abbonamenti e utenze, ridotti a un costo mensile.",
  rimborsi: "La nota spese del mese e i rimborsi ai collaboratori.",
  "riunioni-future": "Agenda di oggi e dei prossimi giorni, con i conflitti da risolvere.",
  "riunioni-note": "Decisioni, azioni e feedback estratti dalle trascrizioni.",
  "archivio-video":
    "Guarda le registrazioni, leggi le trascrizioni e commenta taggando i colleghi. Lo stato della pipeline sul NAS è nella scheda Pipeline.",
  "monitor-braggio": "Stato dei servizi e avanzamento del progetto di monitoraggio.",
};

export const SECTION_META: Record<string, SectionMeta> = Object.fromEntries(
  NAV_TREE.flatMap((section) => [
    [
      section.id,
      { label: section.label, group: "Nucleo", icon: SECTION_ICONS[section.id] ?? FolderKanban, desc: DESC[section.id] ?? "" },
    ],
    ...section.subs.map((sub) => [
      sub.id,
      {
        label: sub.label,
        group: NAV_TREE.find((s) => s.id === NAV_PARENT_OF[sub.id])?.label ?? "Nucleo",
        icon: SUB_ICONS[sub.id] ?? FolderKanban,
        desc: DESC[sub.id] ?? "",
      },
    ]),
  ]),
);
