"use client";

import { memo, useState } from "react";
import { FolderKanban } from "lucide-react";
import { SECTION_META } from "@/components/jarvis/sections/meta";
import { SECTIONS } from "@/components/jarvis/sections/registry";
import { TagFilterBar } from "@/components/jarvis/section-toolbar";
import type { WindowMeta } from "@/components/jarvis/windows";
import { ALL_TAG_IDS, type TagId } from "@/lib/jarvis/data";

/*
  Contenuto di una finestra di sezione. Ogni finestra ha il PROPRIO filtro
  dei perimetri (LBC, Genio, P.IVA, Privato): puoi tenere accanto la stessa
  vista con perimetri diversi. memo: durante trascinamento e ridimensionamento
  il corpo non viene ridisegnato, si muove solo la cornice.

  Le schermate stanno in components/jarvis/sections/, una per file, e si
  registrano in registry.tsx. Il corpo è un contenitore per le container
  query: le schermate si adattano alla larghezza della finestra, non dello
  schermo.
*/

function buildWindowMeta(id: string): WindowMeta {
  const m = SECTION_META[id];
  return {
    title: m?.label ?? id,
    group: m && m.group !== "Nucleo" ? m.group : undefined,
    icon: m?.icon ?? FolderKanban,
  };
}

/* Un oggetto per id, sempre lo stesso: le cornici memoizzate non si ridisegnano per un meta "nuovo". */
const metaCache = new Map<string, WindowMeta>();
export function windowMeta(id: string): WindowMeta {
  let m = metaCache.get(id);
  if (!m) metaCache.set(id, (m = buildWindowMeta(id)));
  return m;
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
  const entry = SECTIONS[id];
  return (
    <div data-subscreen className="@container flex flex-col gap-3 p-4">
      {meta?.desc && <p className="max-w-[62ch] text-[14.5px] leading-relaxed text-[var(--jv-text-dim)]">{meta.desc}</p>}
      {entry?.tagFilter && <TagFilterBar active={tags} onChange={setTags} />}
      {entry ? <entry.Component tags={tags} onNavigate={onNavigate} /> : null}
    </div>
  );
});
