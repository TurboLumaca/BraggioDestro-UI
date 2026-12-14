import { cn } from "@/lib/utils";

/* Marchio Braggio Destro: l'anello. Il logo completo con la scritta è in /brand/logo.webp. */
export function BrandMark({ className }: { className?: string }) {
  return <img src="/brand/logo-mark.svg" alt="" aria-hidden className={cn("h-7 w-7 shrink-0 rounded-full", className)} />;
}

/* La scritta del logo, su due righe, con i colori del tema attivo. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn("flex flex-col whitespace-nowrap leading-none", className)}
      style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
    >
      <span className="text-[15px] font-bold tracking-[0.04em] text-[var(--jv-ink)]">BRAGGIO </span>
      <span className="mt-1 text-[12px] font-normal tracking-[0.14em] text-[var(--jv-text-faint)]">DESTRO</span>
    </span>
  );
}
