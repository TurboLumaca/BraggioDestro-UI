export function ViewMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[var(--jv-border)] bg-[var(--jv-surface)] p-6 text-center">
      <p className="text-[15px] font-semibold text-[var(--jv-ink)]">{title}</p>
      <p className="mt-1.5 text-[13px] leading-5 text-[var(--jv-text-dim)]">{text}</p>
    </div>
  );
}
