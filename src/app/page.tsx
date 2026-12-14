import { ChatApp } from "@/components/jarvis/chat/chat-app";
import { ThemeProvider } from "@/components/jarvis/chat/theme";

/*
  ── Braggio Destro · Chat dell'amministratore (branch mainBot) ──────────────────
  Una sola chat con tutte le conversazioni, quattro aree nella barra
  laterale (Soldi, Collaboratori, Riunioni, Progetti) e le azioni eseguite
  come bolle che si ingrandiscono. L'accesso non è ancora implementato:
  la pagina si apre direttamente come Luca. La vecchia home a ellisse
  orbitale vive in /mappa.
*/
export default function Home() {
  return (
    <ThemeProvider>
      <ChatApp />
    </ThemeProvider>
  );
}
