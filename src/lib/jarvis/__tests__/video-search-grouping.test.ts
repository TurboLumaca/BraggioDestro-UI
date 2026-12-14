import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  centerSnippetAroundMatch,
  groupHitsByVideo,
} from "../video-search-grouping.ts";
import type { BackendVideoSearchHit } from "../gateways/video-gateway.ts";
import type { ArchiveVideo } from "../video-archive-data.ts";

function makeVideo(overrides: Partial<ArchiveVideo> & { id: string; title: string; date: string }): ArchiveVideo {
  return {
    duration: 3600,
    date: overrides.date,
    source: "Colab",
    tag: "GENIO",
    stage: "pronto",
    progress: 100,
    speakers: ["luca"],
    summary: "",
    chapters: [],
    transcript: [],
    ...overrides,
  };
}

describe("centerSnippetAroundMatch", () => {
  it("centers a late keyword in a 300-char segment so the match is never truncated away", () => {
    const prefix = "Allora ragazzi oggi vediamo insieme diversi aspetti operativi della gestione quotidiana del gruppo di lavoro e della comunicazione interna tra i vari reparti aziendali in sede. ";
    const tail = "Questo passaggio è fondamentale perché la fiducia si costruisce giorno dopo giorno con coerenza assoluta e fatti concreti.";
    const full = prefix + tail;
    assert.ok(full.length > 250);

    const snippet = centerSnippetAroundMatch(full, "fiducia", 130);
    assert.ok(snippet.toLowerCase().includes("fiducia"), `Expected 'fiducia' in snippet: ${snippet}`);
    assert.ok(snippet.startsWith("…"), `Expected leading ellipsis in snippet: ${snippet}`);
    assert.ok(snippet.length <= 145, `Snippet too long (${snippet.length}): ${snippet}`);
  });

  it("handles regex metacharacters in query without throwing", () => {
    const text = "Abbiamo confrontato C++ (test) al 100% con il vecchio processo interno.";
    const snippet = centerSnippetAroundMatch(text, "c++ (test)", 60);
    assert.ok(snippet.toLowerCase().includes("c++ (test)"));
  });

  it("returns original text unchanged when shorter than maxChars", () => {
    const short = "La fiducia è la base del team.";
    assert.equal(centerSnippetAroundMatch(short, "fiducia", 150), short);
  });
});

describe("groupHitsByVideo", () => {
  const v1 = makeVideo({ id: "v1", title: "2025-10-21 — SOFT SKILLS ACADEMY", date: "21/10/2025" });
  const v2 = makeVideo({ id: "v2", title: "2025-12-09 — Ambassador Academy", date: "09/12/2025" });
  const v3 = makeVideo({ id: "v3", title: "2026-07-30 — Corso Fiducia e Leadership", date: "30/07/2026" });

  const hits: BackendVideoSearchHit[] = [
    { video_id: "v1", title: v1.title, start_sec: 120, end_sec: 125, timecode: "02:00", text: "Parliamo di fiducia nel team." },
    // Near-duplicate 2s later -> should be deduplicated
    { video_id: "v1", title: v1.title, start_sec: 122, end_sec: 127, timecode: "02:02", text: "Parliamo di fiducia nel team ancora." },
    { video_id: "v1", title: v1.title, start_sec: 600, end_sec: 610, timecode: "10:00", text: "Senza fiducia il gruppo si ferma." },
    { video_id: "v2", title: v2.title, start_sec: 300, end_sec: 308, timecode: "05:00", text: "Questa è fiducia reciproca." },
  ];

  it("groups by video, deduplicates <5s hits, includes title-only matches, and sorts by relevance", () => {
    const groups = groupHitsByVideo(hits, [v1, v2, v3], "fiducia", "relevance");
    assert.equal(groups.length, 3);
    assert.equal(groups[0].video.id, "v1");
    assert.equal(groups[0].hitCount, 2);
    assert.equal(groups[0].hits.length, 2);
    assert.equal(groups[1].video.id, "v2");
    assert.equal(groups[1].hitCount, 1);
    assert.equal(groups[2].video.id, "v3");
    assert.equal(groups[2].hitCount, 0);
    assert.equal(groups[2].titleMatched, true);
  });

  it("sorts by date descending when sortBy is 'date'", () => {
    const groups = groupHitsByVideo(hits, [v1, v2, v3], "fiducia", "date");
    assert.deepEqual(
      groups.map((g) => g.video.id),
      ["v3", "v2", "v1"],
    );
  });
});
