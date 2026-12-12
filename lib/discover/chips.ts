export type DiscoverType = "movie" | "tv";

/** One chip's TMDB query. Parts of several chips are combined with AND. */
export interface ChipRecipe {
  genres?: number[];
  keywords?: number[];
  language?: string;
}

export interface GenreChip {
  slug: string;
  label: string;
  movie: ChipRecipe | null;
  tv: ChipRecipe | null;
  /** Months (0 = January) when the chip is offered; omitted = all year. */
  months?: number[];
}

/**
 * Movie and TV genre IDs differ on TMDB, and TV has no Horror, Thriller or
 * Romance genre. Keywords stand in where they were checked to give sensible
 * results (horror 315058, thriller 316362); Romance is too noisy as a TV
 * keyword, so it is not offered for shows.
 */
export const GENRE_CHIPS: GenreChip[] = [
  { slug: "action", label: "Action", movie: { genres: [28] }, tv: { genres: [10759] } },
  { slug: "comedy", label: "Comedy", movie: { genres: [35] }, tv: { genres: [35] } },
  { slug: "horror", label: "Horror", movie: { genres: [27] }, tv: { keywords: [315058] } },
  { slug: "thriller", label: "Thriller", movie: { genres: [53] }, tv: { keywords: [316362] } },
  { slug: "sci-fi", label: "Sci-Fi", movie: { genres: [878] }, tv: { genres: [10765] } },
  { slug: "romance", label: "Romance", movie: { genres: [10749] }, tv: null },
  { slug: "drama", label: "Drama", movie: { genres: [18] }, tv: { genres: [18] } },
  {
    slug: "anime",
    label: "Anime",
    movie: { genres: [16], language: "ja" },
    tv: { genres: [16], language: "ja" },
  },
  { slug: "superhero", label: "Superhero", movie: { keywords: [9715] }, tv: { keywords: [9715] } },
  { slug: "crime", label: "Crime", movie: { genres: [80] }, tv: { genres: [80] } },
  { slug: "mystery", label: "Mystery", movie: { genres: [9648] }, tv: { genres: [9648] } },
  { slug: "fantasy", label: "Fantasy", movie: { genres: [14] }, tv: null },
  { slug: "adventure", label: "Adventure", movie: { genres: [12] }, tv: null },
  { slug: "animation", label: "Animation", movie: { genres: [16] }, tv: { genres: [16] } },
  { slug: "family", label: "Family", movie: { genres: [10751] }, tv: { genres: [10751] } },
  { slug: "kids", label: "Kids", movie: null, tv: { genres: [10762] } },
  { slug: "reality", label: "Reality", movie: null, tv: { genres: [10764] } },
  { slug: "documentary", label: "Documentary", movie: { genres: [99] }, tv: { genres: [99] } },
  { slug: "history", label: "History", movie: { genres: [36] }, tv: null },
  { slug: "war", label: "War", movie: { genres: [10752] }, tv: { genres: [10768] } },
  { slug: "music", label: "Music", movie: { genres: [10402] }, tv: null },
  { slug: "western", label: "Western", movie: { genres: [37] }, tv: { genres: [37] } },
  {
    slug: "christmas",
    label: "Christmas",
    movie: { keywords: [207317] },
    tv: { keywords: [207317] },
    months: [11],
  },
];

export interface ChipOption {
  slug: string;
  label: string;
}

export function chipsFor(type: DiscoverType, now: Date): ChipOption[] {
  const month = now.getUTCMonth();
  return GENRE_CHIPS.filter(
    (c) => c[type] !== null && (!c.months || c.months.includes(month))
  ).map(({ slug, label }) => ({ slug, label }));
}

export function recipeFor(slug: string, type: DiscoverType): ChipRecipe | null {
  return GENRE_CHIPS.find((c) => c.slug === slug)?.[type] ?? null;
}
