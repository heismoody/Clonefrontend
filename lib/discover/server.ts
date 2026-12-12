import { discoverTitles } from "@/lib/tmdb/client";
import type { Movie, TMDBResponse, TVShow } from "@/lib/tmdb/types";
import { chipsFor, type DiscoverType } from "./chips";
import {
  buildDiscoverQuery,
  SORT_OPTIONS,
  type DiscoverFilters,
} from "./filters";

/** First page of results, or null when TMDB fails (the UI offers a retry). */
export async function loadDiscoverPage(
  type: DiscoverType,
  filters: DiscoverFilters,
  now: Date
): Promise<TMDBResponse<Movie | TVShow> | null> {
  try {
    return await discoverTitles(type, buildDiscoverQuery(type, filters, 1, now));
  } catch (error) {
    console.error("Discover request failed", error);
    return null;
  }
}

export function discoverHeading(
  type: DiscoverType,
  filters: DiscoverFilters,
  now: Date
): { title: string; sortLabel: string } {
  const labels = filters.genres.map(
    (slug) => chipsFor(type, now).find((c) => c.slug === slug)?.label ?? slug
  );
  const noun = type === "movie" ? "movies" : "shows";
  return {
    title: labels.length ? `${labels.join(" + ")} ${noun}` : `All ${noun}`,
    sortLabel:
      SORT_OPTIONS.find((o) => o.value === filters.sort)?.label ?? "Popular",
  };
}
