"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getChatController } from "@/lib/jarvis/controllers/chat-controller";

/*
  VIEW-MODEL React del controller. Non decide nulla: legge lo stato con
  useSyncExternalStore e inoltra le azioni. La logica vive in
  lib/jarvis/controllers/chat-controller.ts.
*/
export function useChat() {
  const controller = getChatController();
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getServerSnapshot);

  useEffect(() => {
    controller.hydrate();
  }, [controller]);

  /* Azioni stabili tra un rendering e l'altro: gli effetti che le usano non si rilanciano. */
  const actions = useMemo(
    () => ({
      send: controller.send.bind(controller),
      patchBubble: controller.patchBubble.bind(controller),
      resetDemo: controller.resetDemo.bind(controller),
    }),
    [controller],
  );

  return { messagesByArea: state.chats, hydrated: state.hydrated, pendingByArea: state.pending, ...actions };
}
