export interface HighlightPart {
  text: string;
  match: boolean;
}

const REGEX_META = /[.*+?^${}()|[\]\\]/g;

/**
 * Divide `text` in segmenti evidenziabili senza usare dangerouslySetInnerHTML.
 * Case-insensitive e sicuro rispetto ai metacaratteri RegExp.
 */
export function splitHighlightMatches(text: string, query: string): HighlightPart[] {
  const q = (query || "").trim();
  if (!q || !text) {
    return [{ text, match: false }];
  }
  const escaped = q.replace(REGEX_META, "\\$&");
  const re = new RegExp(`(${escaped})`, "gi");
  const rawParts = text.split(re);
  const qLower = q.toLowerCase();
  const out: HighlightPart[] = [];
  for (const part of rawParts) {
    if (!part) continue;
    out.push({ text: part, match: part.toLowerCase() === qLower });
  }
  return out.length > 0 ? out : [{ text, match: false }];
}

/**
 * Pulisce una parola selezionata con doppio click rimuovendo spazi e punteggiatura ai bordi.
 */
export function extractSelectedWord(raw: string): string {
  return (raw || "")
    .trim()
    .replace(/^[\s.,;:!?()[\]{}"'«»—–-]+|[\s.,;:!?()[\]{}"'«»—–-]+$/g, "")
    .trim();
}
