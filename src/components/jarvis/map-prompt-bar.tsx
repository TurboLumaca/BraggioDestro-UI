"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Composer } from "@/components/jarvis/chat/composer";
import { AREA_LABEL, type Area } from "@/lib/jarvis/chat/types";
import { stashPendingPrompt } from "@/lib/jarvis/controllers/pending-prompt";

/*
  Barra per fare domande, sempre in fondo alla mappa. La risposta vive nella
  chat: inviando, la domanda passa alla chat e la pagina si apre lì.
*/
export function MapPromptBar() {
  const router = useRouter();
  const [area, setArea] = useState<Area>("soldi");
  const [draft, setDraft] = useState("");

  return (
    <div className="shrink-0 px-4 pt-2 pb-4 md:px-6">
      <div className="mx-auto max-w-[760px]">
        <Composer
          area={area}
          onAreaChange={setArea}
          value={draft}
          onChange={setDraft}
          placeholder={`Chiedi a Jarvis su ${AREA_LABEL[area]}`}
          onSend={(text) => {
            stashPendingPrompt({ text, area });
            router.push("/");
          }}
        />
      </div>
    </div>
  );
}
