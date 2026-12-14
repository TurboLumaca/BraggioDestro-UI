"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Captions,
  ChevronDown,
  Clock,
  Copy,
  Download,
  FileText,
  Gauge,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Eye,
  X,
} from "lucide-react";
import { extractSelectedWord, splitHighlightMatches } from "@/lib/highlight-text";
import { formatCompactDatePill, groupVideosByMonthYear } from "@/lib/video-grouping";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  askVideoQuestion,
  buildWhatsAppExportText,
  consumePendingVideoTarget,
  downloadWhatsAppTranscriptFile,
  ingestNewVideo,
  loadBackendArchiveVideos,
  loadBackendVideoDetailCached,
  loadVideoSearchOverview,
  notifyVideoArchiveCount,
  searchBackendTranscripts,
  subscribePendingVideoTarget,
} from "@/lib/jarvis/controllers/video-controller";
import {
  videoGateway,
  type BackendVideoSearchHit,
  type VideoAskResponse,
  type VideoOverviewResponse,
} from "@/lib/jarvis/gateways/video-gateway";
import { groupHitsByVideo, type VideoSearchSort } from "@/lib/jarvis/video-search-grouping";
import { VideoSearchOverviewCard, VideoSearchResultsList } from "./video-search-overview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { PERIMETER_TAGS } from "@/lib/jarvis/data";
import {
  ARCHIVE_VIDEOS,
  CURRENT_USER_ID,
  SOCIAL_STATUS_LABEL,
  SOCIAL_VIDEOS,
  MENTION_SPLIT,
  STAGE_LABEL,
  TEAM,
  fmtClock,
  memberById,
  memberByMention,
  mentionedIds,
  type ArchiveComment,
  type ArchiveVideo,
  type TeamMember,
} from "@/lib/jarvis/video-archive-data";
import { cn } from "@/lib/utils";
import { VideoWidget } from "./video-widget";

/*
  ── Archivio video (stile YouTube/Vimeo) ────────────────────────────────
  · Lettore con play/pausa, ±10 s, video precedente/successivo, barra di
    avanzamento con i capitoli, velocità, sottotitoli e schermo intero.
    Tastiera sul lettore: Spazio = play/pausa, ←/→ = ∓5 s, J/L = ∓10 s.
  · Sotto il video: trascrizione sincronizzata (si segue, si cerca, un clic
    porta a quel punto), commenti con risposte e menzioni (@) dei colleghi,
    capitoli.
  · Si apre su una griglia di video, come YouTube: cerca, filtri, schede con
    anteprima. Aperto un video, accanto restano gli altri della stessa raccolta.
  · Tre schede: "Video" (registrazioni), "Video social" (quelli realizzati e
    le bozze) e "Pipeline NAS" (storage, catalogazione, coda YouTube).
  Le registrazioni sono simulate (vedi video-archive-data.ts).
*/

const RATES = [0.75, 1, 1.25, 1.5, 2] as const;
const SPEAK_WINDOW = 14; /* secondi in cui un intervento resta "in corso" */

/* ── Avatar ─────────────────────────────────────────────────────────── */

function PersonAvatar({ member, size = 32 }: { member: TeamMember; size?: number }) {
  const initials = member.name
    .split(" ")
    .map((p) => p[0])
    .join("");
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: member.color, fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}

/* ── Testo con menzioni evidenziate ─────────────────────────────────── */

function MentionText({ text }: { text: string }) {
  const parts = text.split(MENTION_SPLIT);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const member = memberByMention(part);
        return (
          <span
            key={i}
            title={member ? `${member.name}, ${member.role}` : undefined}
            className="rounded bg-[var(--jv-ice-soft)] px-1 py-px font-medium text-[var(--jv-cobalt)]"
          >
            @{part}
          </span>
        );
      })}
    </>
  );
}

/* ── Scena simulata della registrazione ─────────────────────────────── */

function Equalizer({ active }: { active: boolean }) {
  return (
    <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-[var(--jv-amber)]"
          animate={active ? { height: [4, 14, 6, 12, 4] } : { height: 4 }}
          transition={active ? { duration: 0.9, repeat: Infinity, delay: i * 0.15 } : { duration: 0.2 }}
        />
      ))}
    </span>
  );
}

function Caption({ caption }: { caption: { speaker: TeamMember; text: string } | null }) {
  if (!caption) return null;
  return (
    <p className="absolute inset-x-6 bottom-3 mx-auto w-fit max-w-[90%] rounded-md bg-black/75 px-3 py-1.5 text-center text-[14.5px] leading-snug text-white">
      <span className="mr-1.5 font-semibold text-[var(--jv-amber-light)]">{caption.speaker.name.split(" ")[0]}:</span>
      {caption.text}
    </p>
  );
}

function PausedBadge() {
  return (
    <span className="pointer-events-none absolute flex h-14 w-14 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
      <Play className="ml-0.5 h-6 w-6" aria-hidden />
    </span>
  );
}

/* Registrazione vera: <video> pilotato dal WatchView (tempo, pausa, velocità). */
function RealStage({
  video,
  videoRef,
  caption,
  paused,
  onToggle,
  onTime,
  onMeta,
  onPlayState,
}: {
  video: ArchiveVideo;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  caption: { speaker: TeamMember; text: string } | null;
  paused: boolean;
  onToggle: () => void;
  onTime: (t: number) => void;
  onMeta: (duration: number) => void;
  onPlayState: (playing: boolean) => void;
}) {
  const [portrait, setPortrait] = useState(false);
  return (
    <div
      className={cn(
        "fullscreen-fill relative flex w-full cursor-pointer select-none items-center justify-center overflow-hidden bg-black",
        /* video verticale (telefono): più alto che largo, centrato */
        portrait ? "h-[min(70vh,640px)]" : "aspect-video",
      )}
      onClick={onToggle}
    >
      <video
        ref={videoRef}
        src={video.src}
        poster={video.poster}
        playsInline
        preload="metadata"
        className="h-full w-full object-contain"
        onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth && v.videoHeight) setPortrait(v.videoHeight > v.videoWidth);
          onMeta(v.duration);
        }}
        onPlay={() => onPlayState(true)}
        onPause={() => onPlayState(false)}
        onEnded={() => onPlayState(false)}
      />
      <Caption caption={caption} />
      {paused && <PausedBadge />}
    </div>
  );
}

function CallStage({
  video,
  speakerId,
  playing,
  caption,
  onToggle,
  paused,
}: {
  video: ArchiveVideo;
  speakerId: string | null;
  playing: boolean;
  caption: { speaker: TeamMember; text: string } | null;
  onToggle: () => void;
  paused: boolean;
}) {
  const cols = Math.min(video.speakers.length, 3);
  return (
    <div
      className="relative flex aspect-video w-full cursor-pointer select-none items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#051E4A_0%,#0B3B8C_62%,#1D5CD6_130%)] fullscreen-fill"
      onClick={onToggle}
    >
      <div
        className="grid w-[86%] gap-3"
        style={{ gridTemplateColumns: `repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` }}
      >
        {video.speakers.map((id) => {
          const m = memberById(id);
          const speaking = speakerId === id;
          return (
            <div
              key={id}
              className={cn(
                "relative flex aspect-[4/3] flex-col items-center justify-center rounded-lg bg-white/10 transition-shadow duration-300",
                speaking ? "shadow-[0_0_0_2px_var(--jv-amber)]" : "shadow-[0_0_0_1px_rgba(255,255,255,0.12)]",
              )}
            >
              <PersonAvatar member={m} size={46} />
              <span className="absolute bottom-1.5 left-2 flex items-center gap-1.5 rounded bg-black/40 px-1.5 py-0.5 text-[12.5px] font-medium text-white">
                {speaking && <Equalizer active={playing} />}
                {m.name}
              </span>
            </div>
          );
        })}
      </div>

      <span className="absolute left-3 top-2.5 rounded bg-black/35 px-2 py-0.5 text-[12.5px] font-medium text-white/90">
        Registrazione · {video.source}
      </span>
      <span className="absolute right-3 top-2.5 rounded bg-black/35 px-2 py-0.5 text-[12px] text-white/70">
        Anteprima simulata
      </span>

      <Caption caption={caption} />
      {paused && <PausedBadge />}
    </div>
  );
}

/* ── Composer di commenti con menzioni (@) ──────────────────────────── */

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function Composer({
  autoFocus,
  placeholder,
  anchor,
  onClearAnchor,
  onSubmit,
  onCancel,
  submitLabel = "Commenta",
}: {
  autoFocus?: boolean;
  placeholder: string;
  anchor?: number | null;
  onClearAnchor?: () => void;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState<{ start: number; q: string } | null>(null);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);

  const matches = useMemo(() => {
    if (!query) return [];
    const q = fold(query.q);
    return TEAM.filter((m) => fold(m.name).split(" ").some((w) => w.startsWith(q)) || fold(m.name).startsWith(q));
  }, [query]);

  /* Rileva "@parola" subito prima del cursore. */
  const detect = (value: string, caret: number) => {
    const m = /(^|\s)@(\p{L}*)$/u.exec(value.slice(0, caret));
    if (m) {
      setQuery({ start: caret - m[2].length - 1, q: m[2] });
      setHi(0);
    } else {
      setQuery(null);
    }
  };

  const insert = (member: TeamMember) => {
    if (!query) return;
    const el = ref.current;
    const caret = el?.selectionStart ?? text.length;
    const next = `${text.slice(0, query.start)}@${member.name} ${text.slice(caret)}`;
    const pos = query.start + member.name.length + 2;
    setText(next);
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  const submit = () => {
    const clean = text.trim();
    if (!clean) return;
    onSubmit(clean);
    setText("");
    setQuery(null);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (query && matches.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setHi((h) => (h + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insert(matches[hi]);
        return;
      }
    }
    if (e.key === "Escape") {
      e.stopPropagation(); /* niente chiusura della finestra mentre si scrive */
      if (query) setQuery(null);
      return;
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="relative flex flex-col gap-2">
      <Textarea
        ref={ref}
        autoFocus={autoFocus}
        value={text}
        rows={2}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          detect(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={onKeyDown}
        onClick={(e) => detect(text, e.currentTarget.selectionStart)}
        className="min-h-[64px] resize-none text-[15px]"
      />

      {query && matches.length > 0 && (
        <ul
          role="listbox"
          aria-label="Colleghi da menzionare"
          className="absolute left-0 top-full z-30 mt-1 w-64 overflow-hidden rounded-lg border border-[var(--jv-border)] bg-[var(--jv-surface)] p-1 shadow-[0_12px_32px_rgba(15,23,42,0.18)]"
        >
          {matches.map((m, i) => (
            <li key={m.id} role="option" aria-selected={i === hi}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault(); /* il textarea non perde il fuoco */
                  insert(m);
                }}
                onMouseEnter={() => setHi(i)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none",
                  i === hi ? "bg-[var(--jv-ice-soft)]" : "hover:bg-[var(--jv-inset)]",
                )}
              >
                <PersonAvatar member={m} size={24} />
                <span className="min-w-0">
                  <span className="block truncate text-[14.5px] font-medium text-[var(--jv-ink)]">{m.name}</span>
                  <span className="block truncate text-[13px] text-[var(--jv-text-faint)]">{m.role}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {anchor != null && onClearAnchor && (
          <button
            type="button"
            onClick={onClearAnchor}
            title="Togli l'aggancio al minuto"
            className="jv-num flex items-center gap-1 rounded-full bg-[var(--jv-ice-soft)] px-2 py-1 text-[13px] font-medium text-[var(--jv-cobalt)] outline-none hover:bg-[var(--jv-slate)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
          >
            <Clock className="h-3 w-3" aria-hidden />
            al minuto {fmtClock(anchor)} ✕
          </button>
        )}
        <span className="jv-label hidden @sm:inline">Scrivi @ per taggare un collega · Ctrl+Invio per inviare</span>
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="text-[14px]">
              Annulla
            </Button>
          )}
          <Button type="button" size="sm" disabled={!text.trim()} onClick={submit} className="text-[14px]">
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Commenti ───────────────────────────────────────────────────────── */

function CommentItem({
  comment,
  isReply,
  onSeek,
  onReply,
}: {
  comment: ArchiveComment;
  isReply?: boolean;
  onSeek: (t: number) => void;
  onReply?: (text: string) => void;
}) {
  const author = memberById(comment.authorId);
  const [replying, setReplying] = useState(false);
  return (
    <li className="flex gap-2.5">
      <PersonAvatar member={author} size={isReply ? 26 : 32} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[14.5px]">
          <span className="font-semibold text-[var(--jv-ink)]">{author.name}</span>
          <span className="text-[13px] text-[var(--jv-text-faint)]">{author.role}</span>
          <span className="text-[13px] text-[var(--jv-text-faint)]">· {comment.when}</span>
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--jv-ink)]">
          {comment.at != null && (
            <button
              type="button"
              onClick={() => onSeek(comment.at!)}
              title="Vai a questo punto del video"
              className="jv-num mr-1.5 rounded bg-[var(--jv-ice-soft)] px-1.5 py-px text-[13.5px] font-medium text-[var(--jv-cobalt)] outline-none hover:bg-[var(--jv-slate)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
            >
              {fmtClock(comment.at)}
            </button>
          )}
          <MentionText text={comment.text} />
        </p>
        {onReply && !replying && (
          <button
            type="button"
            onClick={() => setReplying(true)}
            className="mt-1 text-[13.5px] font-medium text-[var(--jv-text-dim)] outline-none hover:text-[var(--jv-cobalt)] focus-visible:underline"
          >
            Rispondi
          </button>
        )}
        {replying && onReply && (
          <div className="mt-2">
            <Composer
              autoFocus
              placeholder={`Rispondi a ${author.name.split(" ")[0]}`}
              submitLabel="Rispondi"
              onCancel={() => setReplying(false)}
              onSubmit={(t) => {
                onReply(t);
                setReplying(false);
              }}
            />
          </div>
        )}
        {comment.replies.length > 0 && (
          <ul className="mt-3 flex flex-col gap-3 border-l border-[var(--jv-border)] pl-3">
            {comment.replies.map((r) => (
              <CommentItem key={r.id} comment={r} isReply onSeek={onSeek} />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/* ── Vista di un video ──────────────────────────────────────────────── */

function WatchView({
  video,
  comments,
  onComments,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  initialTime,
}: {
  video: ArchiveVideo;
  comments: ArchiveComment[];
  onComments: (next: ArchiveComment[]) => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  initialTime?: number | null;
}) {
  const { toast } = useToast();
  const hasSrc = !!video.src;
  /* Con un file vero la durata la dice il file, non i metadati. */
  const [realDuration, setRealDuration] = useState<number | null>(null);
  const duration = realDuration ?? video.duration;
  const startAt = initialTime != null && initialTime > 0 ? Math.min(initialTime, Math.max(duration, initialTime)) : 0;
  const [time, setTime] = useState(startAt);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [cc, setCc] = useState(true);
  const [fs, setFs] = useState(false);
  const [tab, setTab] = useState("trascrizione");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [follow, setFollow] = useState(true);

  const timeRef = useRef(startAt);
  const mediaRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const seek = useCallback(
    (t: number) => {
      const n = Math.min(Math.max(t, 0), duration);
      timeRef.current = n;
      setTime(n);
      if (mediaRef.current) mediaRef.current.currentTime = n;
    },
    [duration],
  );

  useEffect(() => {
    if (initialTime != null && initialTime > 0) {
      seek(initialTime);
    }
  }, [initialTime, seek]);

  /* La velocità vale anche per il file vero. */
  useEffect(() => {
    if (mediaRef.current) mediaRef.current.playbackRate = rate;
  }, [rate, hasSrc]);

  /* Orologio della riproduzione simulata (solo senza file vero). */
  useEffect(() => {
    if (!playing || hasSrc) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const next = Math.min(duration, timeRef.current + ((now - last) / 1000) * rate);
      last = now;
      timeRef.current = next;
      setTime(next);
      if (next >= duration) setPlaying(false);
    }, 200);
    return () => clearInterval(id);
  }, [playing, rate, duration, hasSrc]);

  useEffect(() => {
    const onChange = () => setFs(document.fullscreenElement === playerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = useCallback(() => {
    const el = mediaRef.current;
    if (el) {
      /* lo stato "playing" segue gli eventi play/pause del <video> */
      if (el.paused) {
        if (el.ended || el.currentTime >= duration - 0.05) seek(0);
        void el.play().catch(() => setPlaying(false));
      } else {
        el.pause();
      }
      return;
    }
    if (timeRef.current >= duration) seek(0);
    setPlaying((p) => !p);
  }, [duration, seek]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void playerRef.current?.requestFullscreen?.();
  };

  const onPlayerKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest("input,textarea,[role=slider],[role=menu]")) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") {
      e.preventDefault();
      toggle();
    } else if (k === "arrowleft") {
      e.preventDefault();
      seek(timeRef.current - 5);
    } else if (k === "arrowright") {
      e.preventDefault();
      seek(timeRef.current + 5);
    } else if (k === "j") seek(timeRef.current - 10);
    else if (k === "l") seek(timeRef.current + 10);
  };

  /* Intervento in corso e sottotitolo. */
  const activeIdx = useMemo(() => {
    let idx = -1;
    video.transcript.forEach((s, i) => {
      if (s.t <= time) idx = i;
    });
    return idx;
  }, [video.transcript, time]);
  const activeSeg = activeIdx >= 0 ? video.transcript[activeIdx] : null;
  const speaking = activeSeg && time - activeSeg.t < SPEAK_WINDOW ? activeSeg : null;
  const caption = cc && speaking ? { speaker: memberById(speaking.speaker), text: speaking.text } : null;

  /* La trascrizione segue il video, senza far scorrere la finestra intera. */
  useEffect(() => {
    if (!follow || search || tab !== "trascrizione" || activeIdx < 0) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-seg="${activeIdx}"]`);
    if (!list || !row) return;
    list.scrollTo({ top: row.offsetTop - list.clientHeight / 3, behavior: "smooth" });
  }, [activeIdx, follow, search, tab]);

  const filtered = useMemo(() => {
    const q = fold(search.trim());
    return video.transcript
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => !q || fold(s.text).includes(q) || fold(memberById(s.speaker).name).includes(q));
  }, [video.transcript, search]);

  const transcriptReach =
    video.stage === "trascrizione" ? Math.round((video.progress / 100) * duration) : null;

  /* ── commenti ── */
  const addComment = (text: string, parentId?: string) => {
    const c: ArchiveComment = {
      id: `c-${Date.now().toString(36)}`,
      authorId: CURRENT_USER_ID,
      text,
      at: parentId ? null : anchor,
      when: "adesso",
      replies: [],
    };
    onComments(
      parentId ? comments.map((p) => (p.id === parentId ? { ...p, replies: [...p.replies, c] } : p)) : [c, ...comments],
    );
    if (!parentId) setAnchor(null);
    const tagged = mentionedIds(text).filter((id) => id !== CURRENT_USER_ID);
    if (tagged.length > 0) {
      const names = tagged.map((id) => memberById(id).name).join(", ");
      toast({
        title: tagged.length === 1 ? `${names} è stato avvisato` : `Avvisati: ${names}`,
        description: "Nel mockup la notifica è simulata. Sarà collegata alle menzioni negli sprint successivi.",
      });
    }
  };

  const commentCount = comments.reduce((n, c) => n + 1 + c.replies.length, 0);
  const tagInfo = PERIMETER_TAGS.filter((t) => video.tags.includes(t.id));

  return (
    <div className="min-w-0">
      {/* lettore */}
      <div
        ref={playerRef}
        tabIndex={0}
        role="group"
        aria-label={`Lettore: ${video.title}`}
        onKeyDown={onPlayerKey}
        className={cn(
          "overflow-hidden rounded-xl bg-[#051E4A] outline-none focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
          fs && "flex h-full flex-col justify-center rounded-none [&_.fullscreen-fill]:aspect-auto [&_.fullscreen-fill]:h-auto [&_.fullscreen-fill]:min-h-0 [&_.fullscreen-fill]:flex-1",
        )}
      >
        {hasSrc ? (
          <RealStage
            video={video}
            videoRef={mediaRef}
            caption={caption}
            paused={!playing}
            onToggle={toggle}
            onTime={(t) => {
              timeRef.current = t;
              setTime(t);
            }}
            onMeta={(d) => {
              if (Number.isFinite(d) && d > 0) {
                setRealDuration(d);
                if (initialTime && initialTime > 0 && mediaRef.current && mediaRef.current.currentTime < 1) {
                  const target = Math.min(initialTime, d);
                  mediaRef.current.currentTime = target;
                  timeRef.current = target;
                  setTime(target);
                }
              }
            }}
            onPlayState={setPlaying}
          />
        ) : (
          <CallStage
            video={video}
            speakerId={speaking?.speaker ?? null}
            playing={playing}
            caption={caption}
            onToggle={toggle}
            paused={!playing}
          />
        )}

        <div className="flex flex-col gap-1.5 bg-[#051E4A] px-3 pb-2 pt-2.5 text-white">
          {/* avanzamento + capitoli */}
          <div className="relative">
            <Slider
              value={[time]}
              min={0}
              max={duration}
              step={duration < 120 ? 0.1 : 1}
              onValueChange={([v]) => seek(v)}
              aria-label="Posizione nel video"
              className="[&_[data-slot=slider-range]]:bg-[var(--jv-cobalt-bright)] [&_[data-slot=slider-thumb]]:size-3 [&_[data-slot=slider-thumb]]:border-white [&_[data-slot=slider-thumb]]:bg-white [&_[data-slot=slider-track]]:bg-white/25"
            />
            {video.chapters.map((c) =>
              c.t > 0 ? (
                <span
                  key={c.t}
                  aria-hidden
                  title={c.title}
                  className="pointer-events-none absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-[#051E4A]"
                  style={{ left: `${(c.t / duration) * 100}%` }}
                />
              ) : null,
            )}
          </div>

          <div className="flex flex-wrap items-center gap-0.5">
            <PlayerButton label={playing ? "Pausa" : "Riproduci"} onClick={toggle}>
              {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            </PlayerButton>
            <PlayerButton label="Video precedente" onClick={onPrev} disabled={!hasPrev}>
              <SkipBack className="h-4 w-4" aria-hidden />
            </PlayerButton>
            <PlayerButton label="Indietro di 10 secondi" onClick={() => seek(timeRef.current - 10)}>
              <RotateCcw className="h-4 w-4" aria-hidden />
            </PlayerButton>
            <PlayerButton label="Avanti di 10 secondi" onClick={() => seek(timeRef.current + 10)}>
              <RotateCw className="h-4 w-4" aria-hidden />
            </PlayerButton>
            <PlayerButton label="Video successivo" onClick={onNext} disabled={!hasNext}>
              <SkipForward className="h-4 w-4" aria-hidden />
            </PlayerButton>
            <span className="jv-num ml-2 text-[14px] text-white/85">
              {fmtClock(time)} / {fmtClock(duration)}
            </span>

            <div className="ml-auto flex items-center gap-0.5">
              <PlayerButton
                label={cc ? "Nascondi i sottotitoli" : "Mostra i sottotitoli"}
                onClick={() => setCc((v) => !v)}
                pressed={cc}
              >
                <Captions className="h-4 w-4" aria-hidden />
              </PlayerButton>
              {/* un clic passa alla velocità successiva: funziona anche a schermo intero */}
              <button
                type="button"
                aria-label={`Velocità di riproduzione: ${rate}×. Clic per cambiarla`}
                title="Velocità di riproduzione"
                onClick={() => setRate((r) => RATES[(RATES.indexOf(r as (typeof RATES)[number]) + 1) % RATES.length])}
                className="flex h-8 items-center gap-1 rounded-md px-2 text-[14px] font-medium text-white/85 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <Gauge className="h-4 w-4" aria-hidden />
                <span className="jv-num">{rate}×</span>
              </button>
              <PlayerButton label={fs ? "Esci dallo schermo intero" : "Schermo intero"} onClick={toggleFullscreen}>
                {fs ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
              </PlayerButton>
            </div>
          </div>
        </div>
      </div>

      {/* titolo e dati */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="font-display text-[20px] font-semibold leading-tight tracking-tight text-[var(--jv-ink)]">
            {video.title}
          </h3>
          <p className="jv-label mt-1">
            {video.date} · {fmtClock(video.duration)} · {video.source}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tagInfo.map((t) => (
            <span key={t.id} className="flex items-center gap-1.5 text-[14px] text-[var(--jv-text-dim)]">
              <span className="h-2 w-2 rounded-full" style={{ background: t.color }} aria-hidden />
              {t.short}
            </span>
          ))}
          {video.stage !== "pronto" && (
            <Badge variant="secondary" className="text-[13px]">
              {STAGE_LABEL[video.stage]}
              {video.stage !== "coda" ? ` ${video.progress}%` : ""}
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const filename = downloadWhatsAppTranscriptFile(video);
              toast({
                title: "File pronto per WhatsApp",
                description: `Scaricato ${filename} con riepilogo e trascrizione.`,
              });
            }}
            className="h-7 gap-1.5 px-2.5 text-[13.5px]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Esporta .txt WhatsApp
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pdfBusy}
            onClick={async () => {
              if (pdfBusy) return;
              setPdfBusy(true);
              try {
                const res = await videoGateway.generateVideoHandoutPdf(video.id);
                window.open(res.pdf_url, "_blank", "noopener,noreferrer");
                toast({
                  title: "Dispensa PDF pronta",
                  description: `Aperta la dispensa di «${res.title}».`,
                });
              } catch {
                toast({
                  title: "Generazione PDF non riuscita",
                  description: "Verifica che il backend Braggio Destro sia attivo e riprova.",
                });
              } finally {
                setPdfBusy(false);
              }
            }}
            className="h-7 gap-1.5 px-2.5 text-[11.5px]"
          >
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileText className="h-3.5 w-3.5" aria-hidden />}
            {pdfBusy ? "Generazione PDF…" : "Dispensa PDF"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(buildWhatsAppExportText(video));
                toast({
                  title: "Copiato per WhatsApp",
                  description: "Riepilogo e trascrizione copiati negli appunti.",
                });
              } catch {
                toast({ title: "Copia non riuscita", description: "Usa Esporta .txt WhatsApp." });
              }
            }}
            className="h-7 gap-1 px-2 text-[13.5px]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            Copia
          </Button>
        </div>
      </div>

      {/* trascrizione · chiedi al video · commenti · capitoli */}
      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList className="h-auto w-fit rounded-none bg-transparent p-0">
          {[
            ["trascrizione", "Trascrizione"],
            ["chiedi", "Chiedi al video"],
            ["commenti", `Commenti (${commentCount})`],
            ["capitoli", "Capitoli"],
          ].map(([v, label]) => (
            <TabsTrigger
              key={v}
              value={v}
              className="h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2 text-[15px] text-[var(--jv-text-dim)] shadow-none data-[state=active]:border-[var(--jv-cobalt)] data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-[var(--jv-cobalt)] data-[state=active]:shadow-none"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="-mt-2 border-t border-[var(--jv-border)]" aria-hidden />

        <TabsContent value="trascrizione" className="pt-3">
          {video.transcript.length === 0 ? (
            <p className="rounded-md bg-[var(--jv-inset)] px-3 py-4 text-[13px] text-[var(--jv-text-dim)]">
              {video.stage === "pronto"
                ? "Caricamento trascrizione…"
                : "La trascrizione non è ancora disponibile: il video è in coda sulla pipeline del NAS."}
            </p>
          ) : (
            <>
              {transcriptReach != null && (
                <p className="mb-2 rounded-md bg-[var(--jv-orange-soft)] px-3 py-2 text-[14.5px] text-[var(--jv-amber-ink)]">
                  Trascrizione in corso ({video.progress}%): disponibile fino a {fmtClock(transcriptReach)}.
                </p>
              )}
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[180px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--jv-text-faint)]" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cerca nella trascrizione (o doppio click su una parola)"
                    aria-label="Cerca nella trascrizione"
                    className={cn("h-8 pl-8 text-[14.5px]", search.trim() ? "pr-24" : "")}
                  />
                  {search.trim() && (
                    <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                      <span className="rounded bg-[var(--jv-orange-soft)] px-1.5 py-0.5 text-[12.5px] font-medium text-[var(--jv-amber-ink)]">
                        {filtered.length} {filtered.length === 1 ? "passaggio" : "passaggi"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        aria-label="Pulisci ricerca"
                        title="Pulisci ricerca"
                        className="rounded p-0.5 text-[var(--jv-text-faint)] hover:bg-[var(--jv-inset)] hover:text-[var(--jv-ink)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-pressed={follow}
                  onClick={() => setFollow((v) => !v)}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
                    follow
                      ? "bg-[var(--jv-ice-soft)] text-[var(--jv-cobalt)]"
                      : "text-[var(--jv-text-faint)] hover:bg-[var(--jv-inset)]",
                  )}
                >
                  Segui il video
                </button>
              </div>
              <ul ref={listRef} className="relative max-h-[320px] overflow-y-auto pr-1" aria-label="Trascrizione">
                {filtered.length === 0 && (
                  <li className="px-2 py-3 text-[15px] text-[var(--jv-text-dim)]">Nessun passaggio corrisponde alla ricerca.</li>
                )}
                {filtered.map(({ s, i }) => {
                  const m = memberById(s.speaker);
                  const active = i === activeIdx;
                  return (
                    <li
                      key={i}
                      data-seg={i}
                      className={cn(
                        "group flex gap-3 rounded-md px-2 py-2 transition-colors",
                        active ? "bg-[var(--jv-ice-soft)]" : "hover:bg-[var(--jv-inset)]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => seek(s.t)}
                        title="Vai a questo punto"
                        className="jv-num mt-px h-fit shrink-0 rounded px-1 py-0.5 text-[13.5px] font-medium text-[var(--jv-cobalt)] outline-none hover:bg-[var(--jv-slate)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
                      >
                        {fmtClock(s.t)}
                      </button>
                      <p
                        className="min-w-0 flex-1 text-[15px] leading-relaxed text-[var(--jv-ink)]"
                        onDoubleClick={() => {
                          const sel = typeof window !== "undefined" ? window.getSelection()?.toString() || "" : "";
                          const word = extractSelectedWord(sel);
                          if (word.length >= 2) {
                            setSearch(word);
                          }
                        }}
                      >
                        <span className="mr-1.5 font-semibold" style={{ color: m.color }}>
                          {m.name.split(" ")[0]}
                        </span>
                        {search.trim()
                          ? splitHighlightMatches(s.text, search).map((part, pIdx) =>
                              part.match ? (
                                <mark
                                  key={pIdx}
                                  className="rounded bg-amber-200/90 px-0.5 font-semibold text-amber-950"
                                >
                                  {part.text}
                                </mark>
                              ) : (
                                <Fragment key={pIdx}>{part.text}</Fragment>
                              ),
                            )
                          : s.text}
                      </p>
                      <button
                        type="button"
                        aria-label={`Commenta il minuto ${fmtClock(s.t)}`}
                        title="Commenta questo punto"
                        onClick={() => {
                          setAnchor(s.t);
                          setTab("commenti");
                        }}
                        className="h-fit shrink-0 rounded p-1 text-[var(--jv-text-faint)] opacity-0 outline-none transition-opacity hover:bg-[var(--jv-slate)] hover:text-[var(--jv-cobalt)] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60 group-hover:opacity-100"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </TabsContent>

        <TabsContent value="chiedi" className="pt-3">
          <VideoAskPanel video={video} onSeek={seek} />
        </TabsContent>

        <TabsContent value="commenti" className="pt-3">
          <div className="flex gap-2.5">
            <PersonAvatar member={memberById(CURRENT_USER_ID)} />
            <div className="min-w-0 flex-1">
              <Composer
                placeholder="Aggiungi un commento"
                anchor={anchor ?? Math.floor(time)}
                onClearAnchor={anchor != null ? () => setAnchor(null) : undefined}
                onSubmit={(t) => addComment(t)}
              />
            </div>
          </div>
          {comments.length === 0 ? (
            <p className="mt-4 text-[15px] text-[var(--jv-text-dim)]">
              Nessun commento. Scrivi il primo e tagga un collega con @.
            </p>
          ) : (
            <ul className="mt-5 flex flex-col gap-5">
              {comments.map((c) => (
                <CommentItem key={c.id} comment={c} onSeek={seek} onReply={(t) => addComment(t, c.id)} />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="capitoli" className="pt-3">
          {video.chapters.length === 0 ? (
            <p className="rounded-md bg-[var(--jv-inset)] px-3 py-4 text-[15px] text-[var(--jv-text-dim)]">
              {video.stage === "catalogazione"
                ? `Capitoli in preparazione: catalogazione AI al ${video.progress}%.`
                : "I capitoli compariranno dopo la trascrizione e la catalogazione AI."}
            </p>
          ) : (
            <ol className="flex flex-col gap-0.5">
              {video.chapters.map((c, i) => {
                const next = video.chapters[i + 1]?.t ?? duration;
                const current = time >= c.t && time < next;
                return (
                  <li key={c.t}>
                    <button
                      type="button"
                      onClick={() => seek(c.t)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
                        current ? "bg-[var(--jv-ice-soft)]" : "hover:bg-[var(--jv-inset)]",
                      )}
                    >
                      <span className="jv-num w-12 shrink-0 text-[13.5px] font-medium text-[var(--jv-cobalt)]">{fmtClock(c.t)}</span>
                      <span className={cn("text-[15px]", current ? "font-semibold text-[var(--jv-ink)]" : "text-[var(--jv-ink)]")}>
                        {c.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function VideoAskPanel({
  video,
  onSeek,
}: {
  video: ArchiveVideo;
  onSeek: (sec: number) => void;
}) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<VideoAskResponse[]>([]);

  const suggestions = [
    "Quali sono i 3 punti chiave di questa registrazione?",
    "Ci sono scadenze, numeri o azioni da fare?",
    "Prepara un breve messaggio WhatsApp di riepilogo per i partecipanti",
  ];

  const ask = async (qText: string) => {
    const clean = qText.trim();
    if (!clean || loading) return;
    setLoading(true);
    setQuestion("");
    try {
      const res = await askVideoQuestion(video, clean);
      setHistory((prev) => [res, ...prev]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex gap-2"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Fai una domanda specifica su questo video…"
          aria-label="Fai una domanda su questo video"
          disabled={loading}
          className="h-9 text-[15px]"
        />
        <Button type="submit" size="sm" disabled={loading || !question.trim()} className="h-9 gap-1.5 px-3">
          <Send className="h-3.5 w-3.5" aria-hidden />
          {loading ? "Analisi…" : "Chiedi"}
        </Button>
      </form>

      {history.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void ask(s)}
              className="rounded-full border border-[var(--jv-border)] bg-[var(--jv-inset)] px-2.5 py-1 text-[13.5px] text-[var(--jv-text-dim)] transition-colors hover:border-[var(--jv-cobalt)] hover:text-[var(--jv-cobalt)]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <ul className="flex max-h-[340px] flex-col gap-3 overflow-y-auto pr-1">
          {history.map((item, idx) => (
            <li
              key={`${item.question}-${idx}`}
              className="rounded-lg border border-[var(--jv-border)] bg-[var(--jv-inset)] p-3"
            >
              <p className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[var(--jv-ink)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--jv-cobalt)]" aria-hidden />
                {item.question}
                <Badge
                  variant="outline"
                  className={cn(
                    "ml-auto text-[10px]",
                    item.mode === "live"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                  )}
                >
                  {item.mode === "live"
                    ? `AI live${item.model ? ` · ${item.model.split("/").pop()?.replace(":free", "")}` : ""}`
                    : "Ricerca locale (AI offline)"}
                </Badge>
              </p>
              {item.mode === "fallback" && item.fallback_reason && (
                <p className="mb-2 rounded border border-amber-500/30 bg-amber-500/5 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-200">
                  {item.fallback_reason}
                </p>
              )}
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--jv-ink)]">{item.answer}</p>
              {item.key_concepts && item.key_concepts.length > 0 && (
                <ul className="mt-2 space-y-1 border-l-2 border-[var(--jv-cobalt)]/40 pl-3 text-[12.5px] leading-relaxed text-[var(--jv-ink)]">
                  {item.key_concepts.map((concept, ki) => (
                    <li key={ki}>• {concept}</li>
                  ))}
                </ul>
              )}
              {item.practical_takeaway && (
                <p className="mt-2 rounded-md bg-[var(--jv-surface)] px-2.5 py-1.5 text-[12px] text-[var(--jv-ink)]">
                  <span className="font-semibold text-[var(--jv-cobalt)]">Spunto pratico: </span>
                  {item.practical_takeaway}
                </p>
              )}
              {item.citations.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {item.citations.map((c, ci) => (
                    <button
                      key={`${c.start_sec}-${ci}`}
                      type="button"
                      onClick={() => onSeek(c.start_sec)}
                      title={c.quote}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[var(--jv-border)] bg-[var(--jv-surface)] px-2 py-1 text-left text-[13.5px] transition-colors hover:border-[var(--jv-cobalt)]"
                    >
                      <span className="jv-num shrink-0 font-semibold text-[var(--jv-cobalt)]">{c.timecode}</span>
                      <span className="truncate text-[var(--jv-text-dim)]">{c.quote}</span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PlayerButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md text-white/85 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 disabled:pointer-events-none disabled:opacity-35",
        pressed && "bg-white/15 text-white",
      )}
    >
      {children}
    </button>
  );
}

/* ── Archivio ───────────────────────────────────────────────────────── */

const toDay = (d: string) => {
  const [g, m, a] = d.split("/").map(Number);
  return a * 10000 + m * 100 + g;
};
const byDateDesc = (a: ArchiveVideo, b: ArchiveVideo) => toDay(b.date) - toDay(a.date);

/* Anteprima senza immagini: sfumatura stabile per video, scura così il testo bianco si legge. */
function thumbBackground(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 52% 20%), hsl(${(h + 35) % 360} 58% 36%))`;
}

function VideoThumb({ v, large = false }: { v: ArchiveVideo; large?: boolean }) {
  return (
    <span
      className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg"
      style={{ background: thumbBackground(v.id) }}
    >
      {v.poster && <img src={v.poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <Play className={cn("relative text-white/85 drop-shadow", large ? "h-8 w-8" : "h-5 w-5")} aria-hidden />
      <span className="jv-num absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-px text-[13px] text-white">
        {fmtClock(v.duration)}
      </span>
    </span>
  );
}

function VideoRow({ v, comments, onOpen }: { v: ArchiveVideo; comments: number; onOpen: () => void }) {
  const social = v.social;
  const pill = formatCompactDatePill(v.date);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left outline-none transition-colors hover:border-[var(--jv-border)] hover:bg-[var(--jv-inset)] focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60"
      >
        <span
          className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-md border border-[var(--jv-border)] bg-[var(--jv-surface)] leading-none transition-colors group-hover:border-[var(--jv-cobalt)]/40 group-hover:bg-[var(--jv-ice-soft)]"
          aria-hidden
        >
          <span className="jv-num text-[13px] font-semibold text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">
            {pill.day}
          </span>
          <span className="mt-0.5 text-[9.5px] font-semibold tracking-wider text-[var(--jv-text-faint)]">
            {pill.monthShort}
          </span>
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 text-[13px] font-medium leading-snug text-[var(--jv-ink)] group-hover:text-[var(--jv-cobalt)]">
            {v.title}
          </span>
          <span className="jv-label flex flex-wrap items-center gap-x-1.5 text-[11.5px]">
            <span>{v.source}</span>
            <span aria-hidden>·</span>
            <span>{v.date}</span>
            {comments > 0 && (
              <>
                <span aria-hidden>·</span>
                <span>{comments} commenti</span>
              </>
            )}
            {social && (
              <>
                <span aria-hidden>·</span>
                <Badge variant={social.status === "pubblicato" ? "neutral" : "outline"} className="text-[10px]">
                  {SOCIAL_STATUS_LABEL[social.status]}
                </Badge>
                {social.views !== undefined ? (
                  <span className="jv-num inline-flex items-center gap-1 text-[11px] text-[var(--jv-text-dim)]">
                    <Eye className="h-3 w-3" aria-hidden />
                    {social.views.toLocaleString("it-IT")}
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--jv-text-dim)]">
                    Uscita {social.planned === "da definire" ? "da definire" : `prevista il ${social.planned}`}
                  </span>
                )}
              </>
            )}
          </span>
        </span>

        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="jv-num inline-flex items-center gap-1 rounded bg-[var(--jv-inset)] px-1.5 py-0.5 text-[11.5px] font-medium text-[var(--jv-text-dim)] group-hover:bg-[var(--jv-surface)] group-hover:text-[var(--jv-cobalt)]">
            <Play className="h-2.5 w-2.5" aria-hidden />
            {fmtClock(v.duration)}
          </span>
          {!social && v.stage !== "pronto" && (
            <span className="text-[10.5px] font-medium text-[var(--jv-amber-ink)]">
              {STAGE_LABEL[v.stage]}
              {v.stage !== "coda" ? ` ${v.progress}%` : ""}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

type Filter = { id: string; label: string; test: (v: ArchiveVideo) => boolean };

/* Nessun filtro di stato per i video: la ricerca basta. */
const VIDEO_FILTERS: Filter[] = [{ id: "tutti", label: "Tutti", test: () => true }];
const SOCIAL_FILTERS: Filter[] = [
  { id: "tutti", label: "Tutti", test: () => true },
  { id: "pubblicato", label: "Pubblicati", test: (v) => v.social?.status === "pubblicato" },
  { id: "in-revisione", label: "In revisione", test: (v) => v.social?.status === "in-revisione" },
  { id: "bozza", label: "Bozze", test: (v) => v.social?.status === "bozza" },
];

const NO_HITS: BackendVideoSearchHit[] = [];

/* Home di una raccolta: ricerca, filtri e griglia di schede. */
function Browse({
  videos,
  filters,
  commentCount,
  onOpen,
  label,
  backendOnline = false,
}: {
  videos: ArchiveVideo[];
  filters: Filter[];
  commentCount: (id: string) => number;
  onOpen: (id: string, startSec?: number) => void;
  label: string;
  backendOnline?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filterId, setFilterId] = useState("tutti");
  const [sortBy, setSortBy] = useState<VideoSearchSort>("relevance");
  const [hitsFor, setHitsFor] = useState<{ q: string; hits: BackendVideoSearchHit[] }>({ q: "", hits: [] });
  const [overviewFor, setOverviewFor] = useState<{ q: string; data: VideoOverviewResponse } | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const filter = filters.find((f) => f.id === filterId) ?? filters[0];
  const q = query.trim().toLowerCase();
  const isSearching = q.length >= 2;
  const searchTranscripts = !!backendOnline && isSearching;
  // Risultati validi solo per la ricerca corrente: niente reset dentro l'effetto.
  const transcriptHits = searchTranscripts && hitsFor.q === q ? hitsFor.hits : NO_HITS;
  const activeOverview = isSearching && overviewFor?.q === q ? overviewFor.data : null;

  useEffect(() => {
    if (!searchTranscripts) return;
    let cancelled = false;
    const t = setTimeout(() => {
      void searchBackendTranscripts(q).then((hits) => {
        if (!cancelled) setHitsFor({ q, hits });
      });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [searchTranscripts, q]);

  const filteredByTab = useMemo(() => videos.filter((v) => filter.test(v)), [videos, filter]);

  const searchGroups = useMemo(
    () => (isSearching ? groupHitsByVideo(transcriptHits, filteredByTab, query, sortBy) : []),
    [isSearching, transcriptHits, filteredByTab, query, sortBy],
  );

  const totalGroupedHits = useMemo(
    () => searchGroups.reduce((acc, g) => acc + g.hitCount, 0),
    [searchGroups],
  );

  const handleSynthesize = useCallback(() => {
    const clean = query.trim();
    const key = clean.toLowerCase();
    if (clean.length < 2 || overviewLoading) return;
    setOverviewLoading(true);
    void loadVideoSearchOverview(clean, transcriptHits)
      .then((data) => {
        setOverviewFor({ q: key, data });
      })
      .finally(() => {
        setOverviewLoading(false);
      });
  }, [query, transcriptHits, overviewLoading]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jv-text-faint)]" aria-hidden />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && isSearching) {
                e.preventDefault();
                handleSynthesize();
              }
            }}
            placeholder={
              backendOnline
                ? "Cerca argomento o parola nelle trascrizioni (Invio per sintesi AI)"
                : "Cerca per titolo o fonte"
            }
            aria-label={`Cerca tra ${label}`}
            className="h-9 pl-8 pr-8 text-[15px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Pulisci ricerca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--jv-text-faint)] hover:text-[var(--jv-ink)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>
        {filters.length > 1 && (
        <div role="group" aria-label="Filtra per stato" className="flex flex-wrap gap-1.5">
          {filters.map((f) => {
            const on = f.id === filterId;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFilterId(f.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[14.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
                  on
                    ? "border-[var(--jv-cobalt)] bg-[var(--jv-cobalt)] text-[var(--jv-on-accent)]"
                    : "border-[var(--jv-border)] bg-[var(--jv-inset)] text-[var(--jv-text-dim)] hover:text-[var(--jv-cobalt)]",
                )}
              >
                {f.label}
                <span className="jv-num ml-1.5 text-[13px] opacity-75">{videos.filter(f.test).length}</span>
              </button>
            );
          })}
        </div>
        )}
      </div>

      {isSearching ? (
        <div className="flex flex-col gap-4">
          {searchGroups.length > 0 && (
            <VideoSearchOverviewCard
              query={query.trim()}
              totalHits={totalGroupedHits}
              totalVideos={searchGroups.length}
              overview={activeOverview}
              loading={overviewLoading}
              onSynthesize={handleSynthesize}
              onOpenAt={onOpen}
            />
          )}
          <VideoSearchResultsList
            groups={searchGroups}
            query={query.trim()}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onOpenAt={onOpen}
          />
        </div>
      ) : filteredByTab.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--jv-border-strong)] bg-[var(--jv-inset)] px-3 py-6 text-center text-[15px] text-[var(--jv-text-dim)]">
          Nessun video corrisponde alla ricerca.
        </p>
      ) : (
        <div aria-label={label} className="flex flex-col gap-4">
          {groupVideosByMonthYear(filteredByTab).map((grp) => (
            <div key={grp.key} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 px-2 pb-1">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--jv-text-dim)]">
                  {grp.label}
                </h3>
                <span className="jv-num rounded-full bg-[var(--jv-inset)] px-1.5 py-px text-[10.5px] text-[var(--jv-text-faint)]">
                  {grp.items.length}
                </span>
                <span className="h-px flex-1 bg-[var(--jv-border)]/70" aria-hidden />
              </div>
              <ul className="flex flex-col divide-y divide-[var(--jv-border)]/45">
                {grp.items.map((v) => (
                  <VideoRow key={v.id} v={v} comments={commentCount(v.id)} onOpen={() => onOpen(v.id)} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function IngestVideoDialog({
  disabled,
  onCreated,
}: {
  disabled: boolean;
  onCreated: (v: ArchiveVideo) => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState("Riunione Operativa");
  const [entityCode, setEntityCode] = useState("GENIO_SRL");
  const [participants, setParticipants] = useState("Luca, Giulia");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || busy) return;
    setBusy(true);
    try {
      const created = await ingestNewVideo({
        topic: topic.trim(),
        category,
        entity_code: entityCode,
        participants: participants.trim() || undefined,
        file,
      });
      onCreated(created);
      toast({ title: "Video catalogato", description: `${created.title} aggiunto all'archivio.` });
      setTopic("");
      setFile(null);
      setOpen(false);
    } catch {
      toast({
        title: "Errore catalogazione",
        description: "Verifica che il backend Braggio Destro (porta 8000) sia attivo.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" disabled={disabled} className="gap-1.5 text-[14px]">
          <Upload className="h-3.5 w-3.5" aria-hidden />
          Cataloga video
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cataloga registrazione video</DialogTitle>
          <DialogDescription>
            Archivia e trascrive il video nel backend Braggio Destro (Zoom o file locale).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="vid-topic" className="text-[14px] font-medium text-[var(--jv-text-dim)]">
              Titolo / Argomento
            </label>
            <Input
              id="vid-topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Es. Riunione trimestrale Genio Rimini"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="vid-cat" className="text-[14px] font-medium text-[var(--jv-text-dim)]">
                Categoria
              </label>
              <select
                id="vid-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 rounded-md border border-[var(--jv-border)] bg-[var(--jv-surface)] px-2.5 text-[15px] text-[var(--jv-ink)]"
              >
                <option value="Riunione Operativa">Riunione Operativa</option>
                <option value="Lezione">Lezione</option>
                <option value="Consulenza">Consulenza</option>
                <option value="Direzione">Direzione</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="vid-ent" className="text-[14px] font-medium text-[var(--jv-text-dim)]">
                Perimetro
              </label>
              <select
                id="vid-ent"
                value={entityCode}
                onChange={(e) => setEntityCode(e.target.value)}
                className="h-9 rounded-md border border-[var(--jv-border)] bg-[var(--jv-surface)] px-2.5 text-[15px] text-[var(--jv-ink)]"
              >
                <option value="GENIO_SRL">Genio Studio Lab</option>
                <option value="LBC_HOLDING">LBC (Holding)</option>
                <option value="PIVA_TITOLARE">P.IVA individuale</option>
                <option value="PRIVATO">Privato</option>
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="vid-part" className="text-[14px] font-medium text-[var(--jv-text-dim)]">
              Partecipanti (opzionale)
            </label>
            <Input
              id="vid-part"
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
              placeholder="Luca, Antonio, Elena"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="vid-file" className="text-[14px] font-medium text-[var(--jv-text-dim)]">
              File video/audio (opzionale: .mp4, .mov, .m4a, .mp3)
            </label>
            <Input
              id="vid-file"
              type="file"
              accept=".mp4,.mkv,.mov,.webm,.m4a,.mp3,.wav"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <DialogFooter className="mt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={busy || !topic.trim()}>
              {busy ? "Catalogazione…" : "Avvia catalogazione"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VideoArchive() {
  const [view, setView] = useState("video");
  /* null = griglia della raccolta; altrimenti il video aperto. */
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [rawArchive, setRawArchive] = useState<ArchiveVideo[]>(ARCHIVE_VIDEOS);
  const [backendOnline, setBackendOnline] = useState(false);
  const [targetTime, setTargetTime] = useState<number | null>(null);

  const openVideo = useCallback((id: string | null, startSec?: number) => {
    setCurrentId(id);
    setTargetTime(startSec != null && startSec > 0 ? startSec : null);
  }, []);

  useEffect(() => {
    let alive = true;
    void loadBackendArchiveVideos().then(({ videos, backendOnline: online }) => {
      if (!alive) return;
      setRawArchive(videos);
      setBackendOnline(online);
      const pending = consumePendingVideoTarget();
      if (pending?.videoId && videos.some((v) => v.id === pending.videoId)) {
        setView("video");
        openVideo(pending.videoId, pending.startSec);
      }
    });
    const unsub = subscribePendingVideoTarget((target) => {
      if (!alive || !target?.videoId) return;
      setView("video");
      openVideo(target.videoId, target.startSec);
    });
    return () => {
      alive = false;
      unsub();
    };
  }, [openVideo]);

  /* Lazy hydration: scarica trascrizione e capitoli solo quando l'utente apre un video. */
  useEffect(() => {
    if (!currentId || !backendOnline) return;
    let alive = true;
    void loadBackendVideoDetailCached(currentId).then((hydrated) => {
      if (!alive || !hydrated) return;
      setRawArchive((prev) => prev.map((v) => (v.id === hydrated.id ? hydrated : v)));
    });
    return () => {
      alive = false;
    };
  }, [currentId, backendOnline]);

  const archive = useMemo(() => [...rawArchive].sort(byDateDesc), [rawArchive]);
  const social = useMemo(() => [...SOCIAL_VIDEOS].sort(byDateDesc), []);
  /* I commenti vivono qui: passando da un video all'altro non si perdono. */
  const [commentsById, setCommentsById] = useState<Record<string, ArchiveComment[]>>(() =>
    Object.fromEntries([...ARCHIVE_VIDEOS, ...SOCIAL_VIDEOS].map((v) => [v.id, v.comments])),
  );
  const commentCount = (id: string) => (commentsById[id] ?? []).reduce((c, x) => c + 1 + x.replies.length, 0);

  const list = view === "social" ? social : archive;
  const index = currentId ? list.findIndex((v) => v.id === currentId) : -1;
  const video = index >= 0 ? list[index] : null;
  const collectionLabel = view === "social" ? "Video social" : "Tutti i video";

  const changeView = (next: string) => {
    setView(next);
    setCurrentId(null);
  };

  return (
    <section aria-label="Archivio video: registrazioni, video social e pipeline" className="@container">
      <Tabs value={view} onValueChange={changeView} className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="h-auto w-fit rounded-md bg-[var(--jv-inset)] p-1">
            <TabsTrigger value="video" className="px-3 py-1.5 text-[14.5px]">
              Video
            </TabsTrigger>
            <TabsTrigger value="social" className="px-3 py-1.5 text-[14.5px]">
              Video social
            </TabsTrigger>
            <TabsTrigger value="pipeline" className="px-3 py-1.5 text-[14.5px]">
              Pipeline NAS
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <IngestVideoDialog
              disabled={!backendOnline}
              onCreated={(created) => {
                setRawArchive((prev) => {
                  const next = [created, ...prev.filter((v) => v.id !== created.id)];
                  notifyVideoArchiveCount(next.length);
                  return next;
                });
                setView("video");
                setCurrentId(created.id);
              }}
            />
          </div>
        </div>

        {(["video", "social"] as const).map((tab) => (
          <TabsContent key={tab} value={tab}>
            {!video ? (
              <Browse
                videos={list}
                filters={tab === "social" ? SOCIAL_FILTERS : VIDEO_FILTERS}
                commentCount={commentCount}
                onOpen={openVideo}
                label={tab === "social" ? "Video social" : "Video dell'archivio"}
                backendOnline={tab === "video" && backendOnline}
              />
            ) : (
              <div className="flex flex-col gap-3">
                <div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => openVideo(null)} className="-ml-2">
                    <ArrowLeft aria-hidden />
                    {collectionLabel}
                  </Button>
                </div>
                <div className="grid gap-5 @[820px]:grid-cols-[minmax(0,1fr)_250px]">
                  <WatchView
                    key={video.id}
                    video={video}
                    initialTime={targetTime}
                    comments={commentsById[video.id] ?? []}
                    onComments={(next) => setCommentsById((prev) => ({ ...prev, [video.id]: next }))}
                    onPrev={() => openVideo(list[index - 1].id)}
                    onNext={() => openVideo(list[index + 1].id)}
                    hasPrev={index > 0}
                    hasNext={index < list.length - 1}
                  />

                  {/* Seconda colonna: uguale per ogni video aperto, anche per quelli social. */}
                  <aside aria-label="Altri video" className="min-w-0">
                    <h3 className="mb-2 flex items-center gap-1.5 text-[14px] font-semibold text-[var(--jv-text-dim)]">
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                      {tab === "social" ? "Video social" : "Archivio"} · {list.length} video
                    </h3>
                    <ul className="flex flex-col gap-2 @[820px]:max-h-[620px] @[820px]:overflow-y-auto @[820px]:pr-1">
                      {list.map((v) => {
                        const n = commentCount(v.id);
                        const current = v.id === currentId;
                        return (
                          <li key={v.id}>
                            <button
                              type="button"
                              onClick={() => openVideo(v.id)}
                              aria-current={current ? "true" : undefined}
                              className={cn(
                                "flex w-full gap-2.5 rounded-lg p-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--jv-cobalt-bright)]/60",
                                current ? "bg-[var(--jv-ice-soft)]" : "hover:bg-[var(--jv-inset)]",
                              )}
                            >
                              <span className="w-[104px] shrink-0">
                                <VideoThumb v={v} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="line-clamp-2 text-[14.5px] font-medium leading-snug text-[var(--jv-ink)]">
                                  {v.title}
                                </span>
                                <span className="jv-label mt-0.5 block">
                                  {v.date}
                                  {n > 0 ? ` · ${n} commenti` : ""}
                                </span>
                                {v.social ? (
                                  <span className="mt-0.5 block text-[13px] font-medium text-[var(--jv-text-dim)]">
                                    {SOCIAL_STATUS_LABEL[v.social.status]} · {v.social.platform}
                                  </span>
                                ) : (
                                  v.stage !== "pronto" && (
                                    <span className="mt-0.5 block text-[13px] font-medium text-[var(--jv-amber-ink)]">
                                      {STAGE_LABEL[v.stage]}
                                      {v.stage !== "coda" ? ` ${v.progress}%` : ""}
                                    </span>
                                  )
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </aside>
                </div>
              </div>
            )}
          </TabsContent>
        ))}

        <TabsContent value="pipeline">
          <VideoWidget />
        </TabsContent>
      </Tabs>
    </section>
  );
}
