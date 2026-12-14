# Architettura di BraggioDestro (MVC)

Interfaccia e copy in italiano. La regola: **la grafica non decide, il controller non disegna, il model non sa nulla di rete né di React.**

```
src/lib/jarvis/
  chat/types.ts            dominio condiviso (Area, Bubble, ChatRequest…)
  models/chat-model.ts     MODEL  stato delle 4 chat + transizioni pure + selettori
  gateways/                 confine col mondo esterno (interfacce + implementazione HTTP)
    chat-gateway.ts          ChatGateway  → POST /api/chat
    chat-storage.ts          ChatStorage  → localStorage (validato)
    gestionale-gateway.ts    GestionaleGateway → /api/gestionale
  controllers/
    chat-controller.ts       CONTROLLER client: send, patchBubble, resetDemo, hydrate; store osservabile
    pending-prompt.ts        passaggio di una domanda dalla mappa alla chat
  server/
    chat-request.ts          validazione del corpo di POST /api/chat
    chat-backend.ts          CONTROLLER server: backend vero (JARVIS_CHAT_URL) o motore simulato
src/components/jarvis/      VIEW  componenti React; use-chat.ts è solo il collegamento
src/app/api/*/route.ts      routes sottili: validano e delegano
```

## Collegare il backend vero

1. Server: imposta `JARVIS_CHAT_URL` (e `JARVIS_CHAT_TOKEN`). Non usare `JARVIS_BACKEND_URL` / `JARVIS_VIDEO_API_URL`: servono al proxy `/api/v1` del backend dei video. `/api/chat` inoltra `ChatRequest` a `POST {url}/chat` e restituisce la `ChatResponse`. Il token resta sul server.
2. Gestionale: scrivi una nuova classe che implementa `GestionaleGateway` e sostituisci `gestionaleGateway` in `gateways/gestionale-gateway.ts`.
3. Cronologia sul server: implementa `ChatStorage` (oggi `LocalChatStorage`) e passala a `new ChatController(...)` in `getChatController()`.

Controller e viste non cambiano.

## Schermate della mappa

Ogni voce di `NAV_TREE` (macro aree e sottocategorie) ha una schermata nel proprio file in `src/components/jarvis/sections/<id>.tsx`. Il registro `sections/registry.tsx` associa id e componente; `section-window.tsx` lo usa per il corpo delle finestre. Titoli e icone stanno in `sections/meta.ts` (stessa fonte della barra laterale e della ruota). I dati fittizi vivono in `src/lib/jarvis/sections/` (con la data dello scenario in `scenario.ts`), gli elementi condivisi in `sections/ui.tsx`. Le schermate si adattano alla larghezza della finestra con le container query (`@xl:`), non a quella dello schermo.
