import { chipsFor, recipeFor, type DiscoverType } from "./chips";

export type SortKey = "popular" | "top" | "newest" | "az";
export type LengthKey = "short" | "medium" | "long";
export type RatedKey = "g" | "pg" | "pg13";
export type StatusKey = "returning" | "ended";

export interface DiscoverFilters {
  genres: string[];
  sort: SortKey;
  from: number | null;
  to: number | null;
  rating: number | null;
  lang: string | null;
  length: LengthKey | null;
  /** Movies only. */
  rated: RatedKey | null;
  /** TV only. */
  status: StatusKey | null;
  /** TV only. */
  miniseries: boolean;
}

export const DEFAULT_FILTERS: DiscoverFilters = {
  genres: [],
  sort: "popular",
  from: null,
  to: null,
  rating: null,
  lang: null,
  length: null,
  rated: null,
  status: null,
  miniseries: false,
};

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "popular", label: "Popular" },
  { value: "top", label: "Top rated" },
  { value: "newest", label: "Newest" },
  { value: "az", label: "A–Z" },
];

export const RATING_OPTIONS = [5, 6, 7, 8] as const;

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "hi", label: "Hindi" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "zh", label: "Chinese" },
  { code: "tr", label: "Turkish" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "th", label: "Thai" },
];

export const LENGTH_OPTIONS: Record<
  DiscoverType,
  { value: LengthKey; label: string; gte?: number; lte?: number }[]
> = {
  movie: [
    { value: "short", label: "Under 90 min", lte: 89 },
    { value: "medium", label: "90–120 min", gte: 90, lte: 120 },
    { value: "long", label: "Over 2 hours", gte: 121 },
  ],
  tv: [
    { value: "short", label: "Under 30 min", lte: 30 },
    { value: "medium", label: "30–60 min", gte: 31, lte: 60 },
    { value: "long", label: "Over 1 hour", gte: 61 },
  ],
};

/** Listed explicitly: certification.lte alone also matches unrated (NR) titles. */
export const RATED_OPTIONS: { value: RatedKey; label: string; certifications: string }[] = [
  { value: "g", label: "All ages (G)", certifications: "G" },
  { value: "pg", label: "Up to PG", certifications: "G|PG" },
  { value: "pg13", label: "Up to PG-13", certifications: "G|PG|PG-13" },
];

export const STATUS_OPTIONS: { value: StatusKey; label: string; code: string }[] = [
  { value: "returning", label: "Still airing", code: "0" },
  { value: "ended", label: "Ended", code: "3" },
];

export const MIN_YEAR = 1950;
export const MAX_PAGE = 500;
const REGION = "US";
const TV_TYPE_MINISERIES = "2";

type RawParams =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function read(params: RawParams, key: string): string | null {
  const value =
    params instanceof URLSearchParams ? params.get(key) : params[key];
  return typeof value === "string" ? value : null;
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value !== null && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function year(value: string | null, max: number): number | null {
  if (!value || !/^\d{4}$/.test(value)) return null;
  const n = Number(value);
  return n >= MIN_YEAR && n <= max ? n : null;
}

export function parseType(params: RawParams): DiscoverType {
  return read(params, "type") === "tv" ? "tv" : "movie";
}

/** URL input is untrusted: anything unknown is dropped, never passed to TMDB. */
export function parseFilters(
  params: RawParams,
  type: DiscoverType,
  now: Date
): DiscoverFilters {
  const allowedGenres = new Set(chipsFor(type, now).map((c) => c.slug));
  const genres = [
    ...new Set(
      (read(params, "genre") ?? "")
        .split(",")
        .filter((slug) => allowedGenres.has(slug))
    ),
  ].slice(0, 5);

  const maxYear = now.getUTCFullYear() + 1;
  let from = year(read(params, "from"), maxYear);
  let to = year(read(params, "to"), maxYear);
  if (from !== null && to !== null && from > to) [from, to] = [to, from];

  const rating = Number(read(params, "rating"));

  return {
    genres,
    sort: oneOf(read(params, "sort"), SORT_OPTIONS.map((o) => o.value)) ?? "popular",
    from,
    to,
    rating: (RATING_OPTIONS as readonly number[]).includes(rating) ? rating : null,
    lang: oneOf(read(params, "lang"), LANGUAGES.map((l) => l.code)),
    length: oneOf(read(params, "length"), ["short", "medium", "long"] as const),
    rated:
      type === "movie"
        ? oneOf(read(params, "rated"), RATED_OPTIONS.map((o) => o.value))
        : null,
    status:
      type === "tv"
        ? oneOf(read(params, "status"), STATUS_OPTIONS.map((o) => o.value))
        : null,
    miniseries: type === "tv" && read(params, "mini") === "1",
  };
}

/** Stable query string for links, cache keys and server actions. */
export function serializeFilters(
  filters: DiscoverFilters,
  type?: DiscoverType
): string {
  const p = new URLSearchParams();
  if (type) p.set("type", type);
  if (filters.genres.length) p.set("genre", filters.genres.join(","));
  if (filters.sort !== "popular") p.set("sort", filters.sort);
  if (filters.from !== null) p.set("from", String(filters.from));
  if (filters.to !== null) p.set("to", String(filters.to));
  if (filters.rating !== null) p.set("rating", String(filters.rating));
  if (filters.lang) p.set("lang", filters.lang);
  if (filters.length) p.set("length", filters.length);
  if (filters.rated) p.set("rated", filters.rated);
  if (filters.status) p.set("status", filters.status);
  if (filters.miniseries) p.set("mini", "1");
  return p.toString();
}

const FILTER_PARAMS = [
  "type", "genre", "sort", "from", "to", "rating", "lang", "length", "rated", "status", "mini",
];

/** True for any filter URL, valid or not, so none of them gets indexed. */
export function hasFilterParams(params: RawParams): boolean {
  return FILTER_PARAMS.some((key) =>
    params instanceof URLSearchParams ? params.has(key) : params[key] !== undefined
  );
}

export const NOINDEX_FILTERED = { index: false, follow: true } as const;

export function isFiltered(filters: DiscoverFilters): boolean {
  return serializeFilters(filters) !== "";
}

/** Filters set in the panel beyond the genre chips, for the badge. */
export function panelFilterCount(filters: DiscoverFilters): number {
  return [
    filters.sort !== "popular",
    filters.from !== null || filters.to !== null,
    filters.rating !== null,
    filters.lang !== null,
    filters.length !== null,
    filters.rated !== null,
    filters.status !== null,
    filters.miniseries,
    filters.genres.length > 1,
  ].filter(Boolean).length;
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export function buildDiscoverQuery(
  type: DiscoverType,
  filters: DiscoverFilters,
  page: number,
  now: Date
): URLSearchParams {
  const today = isoDate(now);
  const q = new URLSearchParams({
    include_adult: "false",
    language: "en-US",
    page: String(Math.min(Math.max(1, Math.trunc(page)), MAX_PAGE)),
  });

  const recipes = filters.genres
    .map((slug) => recipeFor(slug, type))
    .filter((r) => r !== null);
  const genres = [...new Set(recipes.flatMap((r) => r.genres ?? []))];
  const keywords = [...new Set(recipes.flatMap((r) => r.keywords ?? []))];
  const language = filters.lang ?? recipes.find((r) => r.language)?.language;
  // Comma means AND: a title must match every selected chip.
  if (genres.length) q.set("with_genres", genres.join(","));
  if (keywords.length) q.set("with_keywords", keywords.join(","));
  if (language) q.set("with_original_language", language);

  const dateKey = type === "movie" ? "primary_release_date" : "first_air_date";
  let minVotes = 0;

  switch (filters.sort) {
    case "popular":
      q.set("sort_by", "popularity.desc");
      break;
    case "top":
      q.set("sort_by", "vote_average.desc");
      minVotes = type === "movie" ? 300 : 150;
      break;
    case "newest":
      q.set("sort_by", `${dateKey}.desc`);
      if (type === "movie") {
        // Only titles out for home viewing (digital or physical release).
        q.set("region", REGION);
        q.set("with_release_type", "4|5");
        q.set("release_date.lte", today);
      } else {
        q.set("first_air_date.lte", today);
      }
      minVotes = 10;
      break;
    case "az":
      q.set("sort_by", type === "movie" ? "title.asc" : "name.asc");
      minVotes = 50;
      break;
  }

  if (filters.from !== null) q.set(`${dateKey}.gte`, `${filters.from}-01-01`);
  if (filters.to !== null) {
    const end = `${filters.to}-12-31`;
    const current = q.get(`${dateKey}.lte`);
    q.set(`${dateKey}.lte`, current && current < end ? current : end);
  }

  if (filters.rating !== null) {
    q.set("vote_average.gte", String(filters.rating));
    minVotes = Math.max(minVotes, 50);
  }
  if (minVotes) q.set("vote_count.gte", String(minVotes));

  const length = LENGTH_OPTIONS[type].find((o) => o.value === filters.length);
  if (length?.gte) q.set("with_runtime.gte", String(length.gte));
  if (length?.lte) q.set("with_runtime.lte", String(length.lte));

  const rated = RATED_OPTIONS.find((o) => o.value === filters.rated);
  if (type === "movie" && rated) {
    q.set("certification_country", REGION);
    q.set("certification", rated.certifications);
  }

  if (type === "tv") {
    const status = STATUS_OPTIONS.find((o) => o.value === filters.status);
    if (status) q.set("with_status", status.code);
    if (filters.miniseries) q.set("with_type", TV_TYPE_MINISERIES);
  }

  return q;
}
