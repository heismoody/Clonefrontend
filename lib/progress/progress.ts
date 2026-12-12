export type ProgressMediaType = "movie" | "tv";

export interface ProgressEntry {
  id: number;
  type: ProgressMediaType;
  title: string;
  backdropPath: string | null;
  season: number | null;
  episode: number | null;
  /** Seconds. 0 with duration 0 means the next episode is queued, unstarted. */
  position: number;
  duration: number;
  updatedAt: number;
}

export interface SeasonInfo {
  season_number: number;
  episode_count: number;
}

export interface PlaybackSample {
  id: number;
  type: ProgressMediaType;
  title: string;
  backdropPath: string | null;
  season: number | null;
  episode: number | null;
  position: number;
  duration: number;
  ended?: boolean;
  seasons?: SeasonInfo[];
}

export const MAX_ENTRIES = 20;
/** A title must be watched this long before it joins the row. */
export const MIN_WATCHED_SECONDS = 120;
/** Past this share of the runtime, a title counts as finished (credits). */
export const FINISHED_RATIO = 0.9;
/** Resume a little early so the viewer regains context. */
export const RESUME_REWIND_SECONDS = 5;

const MAX_DURATION_SECONDS = 24 * 60 * 60;

const isWholeNumber = (v: unknown, min: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min;

const isSeconds = (v: unknown): v is number =>
  typeof v === "number" &&
  Number.isFinite(v) &&
  v >= 0 &&
  v <= MAX_DURATION_SECONDS;

function toEntry(value: unknown): ProgressEntry | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;

  if (!isWholeNumber(v.id, 1)) return null;
  if (v.type !== "movie" && v.type !== "tv") return null;
  if (typeof v.title !== "string" || !v.title.trim()) return null;
  if (v.backdropPath !== null && typeof v.backdropPath !== "string") return null;
  if (!isSeconds(v.position) || !isSeconds(v.duration)) return null;
  if (!isWholeNumber(v.updatedAt, 0)) return null;

  if (v.type === "tv") {
    if (!isWholeNumber(v.season, 0) || !isWholeNumber(v.episode, 1)) return null;
  } else if (v.season !== null || v.episode !== null) {
    return null;
  }

  return {
    id: v.id,
    type: v.type,
    title: v.title.slice(0, 200),
    backdropPath: typeof v.backdropPath === "string" ? v.backdropPath : null,
    season: v.type === "tv" ? (v.season as number) : null,
    episode: v.type === "tv" ? (v.episode as number) : null,
    position: Math.min(v.position, v.duration || v.position),
    duration: v.duration,
    updatedAt: v.updatedAt,
  };
}

const sameTitle = (
  a: { id: number; type: ProgressMediaType },
  b: { id: number; type: ProgressMediaType }
) => a.id === b.id && a.type === b.type;

/** Stored data is untrusted: anything malformed is dropped, never thrown. */
export function parseEntries(raw: string | null): ProgressEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const entries: ProgressEntry[] = [];
  for (const item of data) {
    const entry = toEntry(item);
    if (entry && !entries.some((e) => sameTitle(e, entry))) entries.push(entry);
  }
  return sortAndCap(entries);
}

function sortAndCap(entries: ProgressEntry[]): ProgressEntry[] {
  return [...entries]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_ENTRIES);
}

export function upsertEntry(
  entries: ProgressEntry[],
  entry: ProgressEntry
): ProgressEntry[] {
  return sortAndCap([entry, ...entries.filter((e) => !sameTitle(e, entry))]);
}

export function removeEntry(
  entries: ProgressEntry[],
  type: ProgressMediaType,
  id: number
): ProgressEntry[] {
  return entries.filter((e) => !sameTitle(e, { type, id }));
}

/** The episode after this one, crossing into the next season; specials are skipped. */
export function nextEpisode(
  seasons: SeasonInfo[],
  season: number,
  episode: number
): { season: number; episode: number } | null {
  const current = seasons.find((s) => s.season_number === season);
  if (current && episode < current.episode_count) {
    return { season, episode: episode + 1 };
  }
  const following = seasons
    .filter((s) => s.season_number > season && s.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number)[0];
  return following ? { season: following.season_number, episode: 1 } : null;
}

export function recordProgress(
  entries: ProgressEntry[],
  sample: PlaybackSample,
  now: number
): ProgressEntry[] {
  const { position, duration } = sample;
  if (!isSeconds(duration) || duration <= 0 || !isSeconds(position)) {
    return entries;
  }

  const base = {
    id: sample.id,
    type: sample.type,
    title: sample.title,
    backdropPath: sample.backdropPath,
    updatedAt: now,
  };

  const finished = sample.ended || position / duration >= FINISHED_RATIO;
  if (finished) {
    if (sample.type === "movie" || sample.season === null || sample.episode === null) {
      return removeEntry(entries, sample.type, sample.id);
    }
    const next = nextEpisode(sample.seasons ?? [], sample.season, sample.episode);
    if (!next) return removeEntry(entries, sample.type, sample.id);
    return upsertEntry(entries, { ...base, ...next, position: 0, duration: 0 });
  }

  const existing = entries.find((e) => sameTitle(e, sample));
  const isSameEpisode =
    existing?.season === sample.season && existing?.episode === sample.episode;
  // Below the threshold only an entry for this exact episode is updated, so a
  // brief look does not add a title or overwrite another episode's progress.
  if (position < MIN_WATCHED_SECONDS && !isSameEpisode) return entries;

  return upsertEntry(entries, {
    ...base,
    season: sample.type === "tv" ? sample.season : null,
    episode: sample.type === "tv" ? sample.episode : null,
    position: Math.min(position, duration),
    duration,
  });
}

/** Seconds to resume from, or null when playback should start at the beginning. */
export function resumePosition(
  entries: ProgressEntry[],
  target: {
    id: number;
    type: ProgressMediaType;
    season: number | null;
    episode: number | null;
  }
): number | null {
  const entry = entries.find((e) => sameTitle(e, target));
  if (!entry || entry.duration <= 0) return null;
  if (entry.season !== target.season || entry.episode !== target.episode) {
    return null;
  }
  if (entry.position / entry.duration >= FINISHED_RATIO) return null;
  const from = Math.floor(entry.position - RESUME_REWIND_SECONDS);
  return from > 0 ? from : null;
}

export function episodeLabel(entry: ProgressEntry): string | null {
  return entry.type === "tv" && entry.season !== null && entry.episode !== null
    ? `S${entry.season} E${entry.episode}`
    : null;
}

export function remainingLabel(entry: ProgressEntry): string {
  if (entry.duration <= 0) return "Up next";
  const minutes = Math.ceil(Math.max(0, entry.duration - entry.position) / 60);
  if (minutes < 60) return `${Math.max(1, minutes)}m left`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}hr ${rest}m left` : `${hours}hr left`;
}

export function progressPercent(entry: ProgressEntry): number {
  if (entry.duration <= 0) return 0;
  return Math.min(100, Math.max(0, (entry.position / entry.duration) * 100));
}

export function watchHref(entry: ProgressEntry): string {
  const params = new URLSearchParams({ id: String(entry.id), type: entry.type });
  if (entry.type === "tv" && entry.season !== null && entry.episode !== null) {
    params.set("season", String(entry.season));
    params.set("episode", String(entry.episode));
  }
  return `/watch?${params.toString()}`;
}
