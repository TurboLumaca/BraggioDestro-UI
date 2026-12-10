"use client";

import { memo, useState } from "react";
import { SECTION_META, SectionContent } from "@/components/jarvis/section-panels";
import { TagFilterBar } from "@/components/jarvis/section-toolbar";
import type { WindowMeta } from "@/components/jarvis/windows";
import { ALL_TAG_IDS, type TagId } from "@/lib/jarvis/data";

/*
  Contenuto di una finestra di sezione. Ogni finestra ha il PROPRIO filtro
  dei perimetri (LBC, Genio, P.IVA, Privato): puoi tenere accanto la stessa
  vista con perimetri diversi. memo: durante trascinamento e ridimensionamento
  il corpo non viene ridisegnato, si muove solo la cornice.
*/

/* Pannelli che non dipendono dai perimetri: niente filtro. */
const NO_TAG_FILTER = new Set(["archivio-video", "monitor-braggio"]);

export function windowMeta(id: string): WindowMeta {
  const m = SECTION_META[id];
  return { title: m?.label ?? id, group: m && m.group !== "Nucleo" ? m.group : undefined, icon: m.icon };
}

export const SectionWindowBody = memo(function SectionWindowBody({
  id,
  onNavigate,
}: {
  id: string;
  onNavigate: (id: string) => void;
}) {
  const [tags, setTags] = useState<TagId[]>(ALL_TAG_IDS);
  const meta = SECTION_META[id];
  return (
    <div className="flex flex-col gap-3 p-4">
      {meta && <p className="max-w-[62ch] text-[12.5px] leading-relaxed text-[var(--jv-text-dim)]">{meta.desc}</p>}
      {!NO_TAG_FILTER.has(id) && <TagFilterBar active={tags} onChange={setTags} />}
      <div className="grid grid-cols-12 gap-4">
        <SectionContent id={id} tags={tags} onNavigate={onNavigate} />
      </div>
    </div>
  );
});
