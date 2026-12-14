"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, Check, ChevronDown, File as FileIcon, Mic, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { AREAS, AREA_LABEL, type Area, type LocalAttachment } from "@/lib/jarvis/chat/types";
import { cn } from "@/lib/utils";

const MAX_FILES = 6;
const MAX_BYTES = 25 * 1024 * 1024;

export function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export interface ComposerProps {
  area: Area;
  onAreaChange?: (area: Area) => void;
  pending?: boolean;
  value: string;
  onChange: (value: string) => void;
  onSend: (text: string, attachments: LocalAttachment[]) => void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}

/*
  Barra di scrittura: testo libero, allegati da selettore, trascinamento o
  incolla. Invio manda, Maiusc+Invio va a capo. Gli allegati partono come
  metadati (nome, peso, tipo): l'elaborazione vera arriva con i connettori.
*/
export function Composer({
  area,
  onAreaChange,
  value,
  onChange,
  onSend,
  disabled,
  placeholder,
  autoFocus,
  className,
}: ComposerProps) {
  const { toast } = useToast();
  const [files, setFiles] = useState<LocalAttachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef(files);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  /* Altezza che segue il testo, fino a un massimo. */
  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus) taRef.current?.focus();
  }, [autoFocus]);

  /* Anteprime non inviate: rilascia gli URL locali allo smontaggio. */
  useEffect(
    () => () => {
      filesRef.current.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
    },
    [],
  );

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const incoming = Array.from(list);
      if (incoming.length === 0) return;
      /* Avvisi e URL di anteprima fuori dall'aggiornamento di stato, che deve restare puro. */
      const next = [...filesRef.current];
      for (const f of incoming) {
        if (next.length >= MAX_FILES) {
          toast({ title: "Troppi allegati", description: `Al massimo ${MAX_FILES} per messaggio.` });
          break;
        }
        if (f.size > MAX_BYTES) {
          toast({ title: "File troppo grande", description: `${f.name} supera i 25 MB.` });
          continue;
        }
        next.push({
          name: f.name,
          size: f.size,
          type: f.type || "application/octet-stream",
          previewUrl: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined,
        });
      }
      filesRef.current = next;
      setFiles(next);
    },
    [toast],
  );

  const removeFile = (i: number) => {
    const f = files[i];
    if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
    setFiles(files.filter((_, j) => j !== i));
  };

  const canSend = !disabled && (value.trim().length > 0 || files.length > 0);

  const submit = () => {
    if (!canSend) return;
    const text = value.trim() || "Ti allego dei file.";
    onSend(text, files);
    /* Le anteprime passano al messaggio inviato: non vanno rilasciate. */
    setFiles([]);
    onChange("");
  };

  return (
    <div
      className={cn(
        "neu-inset relative rounded-[26px] border bg-[var(--jv-surface)] transition-colors",
        dragging
          ? "border-[var(--jv-cobalt-bright)] bg-[var(--jv-ice-soft)]"
          : "border-[var(--jv-border)] focus-within:border-[var(--jv-cobalt)]/55",
        "shadow-[0_14px_30px_-24px_rgb(0_0_0/0.8)]",
        className,
      )}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length > 0) {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }
        setDragging(false);
      }}
    >
      <AnimatePresence initial={false}>
        {files.length > 0 && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex flex-wrap gap-2 overflow-hidden px-3 pt-3"
            aria-label="Allegati"
          >
            {files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex max-w-[220px] items-center gap-2 rounded-lg bg-[var(--jv-inset)] py-1 pr-1 pl-1"
              >
                {f.previewUrl ? (
                  <img src={f.previewUrl} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]">
                    <FileIcon className="h-4 w-4" aria-hidden />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-medium text-[var(--jv-ink)]">{f.name}</span>
                  <span className="jv-num block text-[10.5px] text-[var(--jv-text-faint)]">{fmtSize(f.size)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  aria-label={`Rimuovi ${f.name}`}
                  className="ml-0.5 rounded p-1 text-[var(--jv-text-faint)] outline-none hover:bg-[var(--jv-slate)] hover:text-[var(--jv-ink)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt)]/70"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="flex min-h-[52px] items-center gap-1.5 px-2 py-1.5">
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => inputRef.current?.click()}
          aria-label="Allega file"
          title="Allega file"
          className="size-9 shrink-0 rounded-full bg-[var(--jv-inset)] text-[var(--jv-ink)] hover:bg-[var(--jv-slate)]"
        >
          <Plus className="size-4" aria-hidden />
        </Button>

        <textarea
          ref={taRef}
          value={value}
          rows={1}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length > 0) {
              e.preventDefault();
              addFiles(e.clipboardData.files);
            }
          }}
          placeholder={placeholder ?? "Ask me anything"}
          enterKeyHint="send"
          aria-label="Messaggio per Jarvis"
          className="block max-h-[160px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[16px] leading-7 text-[var(--jv-ink)] outline-none placeholder:text-[var(--jv-text-faint)]"
        />

        {onAreaChange ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Area della chat: ${AREA_LABEL[area]}. Cambia area`}
                className="neu-raised hidden h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--jv-border)] px-3 text-[12px] font-medium text-[var(--jv-text-dim)] outline-none transition-colors hover:bg-[var(--jv-inset)] hover:text-[var(--jv-ink)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-[state=open]:text-[var(--jv-cobalt)] sm:inline-flex"
              >
                <span>{AREA_LABEL[area]}</span>
                <ChevronDown className="size-3.5 opacity-60" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-60">
              <DropdownMenuLabel className="text-[11px] font-medium text-[var(--jv-text-faint)]">
                Di che area parli?
              </DropdownMenuLabel>
              {AREAS.map((a) => (
                <DropdownMenuItem key={a.id} onSelect={() => onAreaChange(a.id)} className="gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">{a.label}</span>
                    <span className="block truncate text-[11px] text-[var(--jv-text-faint)]">{a.hint}</span>
                  </span>
                  {a.id === area && <Check className="size-4 shrink-0" aria-hidden />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="neu-raised hidden h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--jv-border)] px-3 text-[12px] font-medium text-[var(--jv-text-dim)] sm:inline-flex">
            <span>{AREA_LABEL[area]}</span>
            <ChevronDown className="size-3.5 opacity-60" aria-hidden />
          </span>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() =>
            toast({
              title: "Dettatura vocale",
              description: "L'input vocale non è attivo in questa anteprima.",
            })
          }
          aria-label="Input vocale"
          title="Input vocale"
          className="size-9 shrink-0 rounded-full border border-[var(--jv-border)] text-[var(--jv-text-dim)] hover:bg-[var(--jv-inset)] hover:text-[var(--jv-ink)]"
        >
          <Mic className="size-4" aria-hidden />
        </Button>

        <Button
          type="button"
          size="icon"
          onClick={submit}
          disabled={!canSend}
          aria-label="Invia messaggio"
          className="jv-btn-primary size-9 shrink-0 rounded-full disabled:opacity-35"
        >
          <ArrowUp className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
