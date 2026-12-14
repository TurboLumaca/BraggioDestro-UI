import {
  Armchair,
  Contact,
  Banknote,
  CalendarClock,
  Film,
  FolderKanban,
  MonitorDot,
  Receipt,
  Repeat,
  StickyNote,
  Undo2,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/* Icone delle aree e delle sottocategorie: una sola fonte per barra laterale e mappa. */
export const SECTION_ICONS: Record<string, LucideIcon> = {
  soldi: Wallet,
  ufficio: Users,
  riunioni: Video,
  progetti: FolderKanban,
};

export const SUB_ICONS: Record<string, LucideIcon> = {
  liquidita: Banknote,
  fisco: Receipt,
  "costi-fissi": Repeat,
  rimborsi: Undo2,
  "riunioni-future": CalendarClock,
  "riunioni-note": StickyNote,
  "archivio-video": Film,
  "monitor-braggio": MonitorDot,
  postazioni: Armchair,
  collaboratori: Contact,
};
