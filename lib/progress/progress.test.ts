import { describe, expect, it } from "vitest";
import {
  MAX_ENTRIES,
  nextEpisode,
  parseEntries,
  recordProgress,
  remainingLabel,
  resumePosition,
  watchHref,
  type PlaybackSample,
  type ProgressEntry,
} from "./progress";

const movie = (overrides: Partial<PlaybackSample> = {}): PlaybackSample => ({
  id: 1263337,
  type: "movie",
  title: "Example Movie",
  backdropPath: "/backdrop.jpg",
  season: null,
  episode: null,
  position: 600,
  duration: 6000,
  ...overrides,
});

const show = (overrides: Partial<PlaybackSample> = {}): PlaybackSample => ({
  id: 69740,
  type: "tv",
  title: "Ozark",
  backdropPath: null,
  season: 3,
  episode: 4,
  position: 900,
  duration: 3600,
  seasons: [
    { season_number: 0, episode_count: 2 },
    { season_number: 3, episode_count: 10 },
    { season_number: 4, episode_count: 14 },
  ],
  ...overrides,
});

describe("recordProgress", () => {
  it("adds a title once it has been watched long enough", () => {
    const [entry] = recordProgress([], movie(), 1);
    expect(entry).toMatchObject({ id: 1263337, position: 600, duration: 6000 });
  });

  it("ignores a brief look at a new title", () => {
    expect(recordProgress([], movie({ position: 30 }), 1)).toEqual([]);
  });

  it("keeps tracking the same episode after rewinding to the start", () => {
    const entries = recordProgress([], show(), 1);
    const [entry] = recordProgress(entries, show({ position: 10 }), 2);
    expect(entry.position).toBe(10);
  });

  it("does not let a brief look at another episode overwrite progress", () => {
    const entries = recordProgress([], show(), 1);
    expect(recordProgress(entries, show({ episode: 5, position: 20 }), 2)).toBe(
      entries
    );
  });

  it("skips samples before the duration is known", () => {
    const entries: ProgressEntry[] = [];
    expect(recordProgress(entries, movie({ duration: 0 }), 1)).toBe(entries);
  });

  it("removes a finished movie", () => {
    const entries = recordProgress([], movie(), 1);
    expect(recordProgress(entries, movie({ position: 5500 }), 2)).toEqual([]);
  });

  it("queues the next episode when one finishes", () => {
    const [entry] = recordProgress([], show({ ended: true }), 1);
    expect(entry).toMatchObject({ season: 3, episode: 5, position: 0, duration: 0 });
  });

  it("crosses into the next season after a season finale", () => {
    const [entry] = recordProgress([], show({ episode: 10, ended: true }), 1);
    expect(entry).toMatchObject({ season: 4, episode: 1 });
  });

  it("removes a show after its final episode", () => {
    const entries = recordProgress([], show(), 1);
    expect(
      recordProgress(entries, show({ season: 4, episode: 14, ended: true }), 2)
    ).toEqual([]);
  });

  it("keeps one entry per title, most recent first, capped", () => {
    let entries: ProgressEntry[] = [];
    for (let i = 1; i <= MAX_ENTRIES + 5; i++) {
      entries = recordProgress(entries, movie({ id: i }), i);
    }
    entries = recordProgress(entries, movie({ id: 10, position: 700 }), 100);
    expect(entries).toHaveLength(MAX_ENTRIES);
    expect(entries[0]).toMatchObject({ id: 10, position: 700 });
    expect(entries.filter((e) => e.id === 10)).toHaveLength(1);
  });
});

describe("nextEpisode", () => {
  it("returns null without season data", () => {
    expect(nextEpisode([], 1, 1)).toBeNull();
  });
});

describe("parseEntries", () => {
  it("survives corrupt or hostile storage", () => {
    expect(parseEntries("not json")).toEqual([]);
    expect(parseEntries('{"a":1}')).toEqual([]);
    expect(
      parseEntries(
        JSON.stringify([
          { id: -1, type: "movie" },
          { ...recordProgress([], movie(), 1)[0], position: "x" },
          { ...recordProgress([], movie(), 1)[0], type: "anime" },
        ])
      )
    ).toEqual([]);
  });

  it("round-trips valid entries", () => {
    const entries = recordProgress([], show(), 1);
    expect(parseEntries(JSON.stringify(entries))).toEqual(entries);
  });
});

describe("resumePosition", () => {
  const entries = recordProgress([], show({ position: 2300 }), 1);

  it("resumes slightly before where the viewer stopped", () => {
    expect(resumePosition(entries, show())).toBe(2295);
  });

  it("starts other episodes from the beginning", () => {
    expect(resumePosition(entries, show({ episode: 5 }))).toBeNull();
  });
});

describe("labels", () => {
  const entry = (position: number, duration: number) =>
    ({ ...recordProgress([], movie(), 1)[0], position, duration });

  it("formats remaining time like the design", () => {
    expect(remainingLabel(entry(600, 6000))).toBe("1hr 30m left");
    expect(remainingLabel(entry(3600, 5880))).toBe("38m left");
    expect(remainingLabel(entry(5990, 6000))).toBe("1m left");
    expect(remainingLabel(entry(0, 0))).toBe("Up next");
  });

  it("links episodes to the right season and episode", () => {
    const [ep] = recordProgress([], show(), 1);
    expect(watchHref(ep)).toBe("/watch?id=69740&type=tv&season=3&episode=4");
  });
});
