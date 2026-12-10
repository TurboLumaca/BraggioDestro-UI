import type { ChatRequest, ChatResponse } from "@/lib/jarvis/chat/types";

/*
  GATEWAY. Il solo punto in cui il client parla con chi risponde alle
  domande. Oggi risponde la route interna /api/chat (motore simulato); con il
  backend vero basta un'altra implementazione di questa interfaccia, senza
  toccare controller e viste.
*/
export interface ChatGateway {
  send(request: ChatRequest): Promise<ChatResponse>;
}

export class ChatGatewayError extends Error {
  constructor(
    message: string,
    readonly kind: "server" | "network",
  ) {
    super(message);
  }
}

export class HttpChatGateway implements ChatGateway {
  constructor(private readonly endpoint = "/api/chat") {}

  async send(request: ChatRequest): Promise<ChatResponse> {
    let res: Response;
    try {
      res = await fetch(this.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
    } catch {
      throw new ChatGatewayError("Non riesco a raggiungere il server. Controlla la connessione e riprova.", "network");
    }
    if (!res.ok) {
      throw new ChatGatewayError("Il gestionale non ha risposto come previsto. Riprova tra un attimo.", "server");
    }
    return (await res.json()) as ChatResponse;
  }
}
