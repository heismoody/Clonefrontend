"use server";

import { discoverTitles } from "@/lib/tmdb/client";
import {
  buildDiscoverQuery,
  MAX_PAGE,
  parseFilters,
} from "@/lib/discover/filters";
import type { DiscoverType } from "@/lib/discover/chips";
import type { Movie, TVShow } from "@/lib/tmdb/types";

/** Shuffle only draws from the best-known matches. */
const SHUFFLE_MAX_PAGE = 10;
const MAX_QUERY_LENGTH = 500;
const MAX_EXCLUDED = 50;

// Server actions are public endpoints: re-validate everything the client sends.
function readInput(type: unknown, query: unknown) {
  if (type !== "movie" && type !== "tv") throw new Error("Invalid type");
  if (typeof query !== "string" || query.length > MAX_QUERY_LENGTH) {
    throw new Error("Invalid filters");
  }
  const now = new Date();
  const filters = parseFilters(new URLSearchParams(query), type, now);
  return { type: type as DiscoverType, filters, now };
}

export async function discoverPageAction(
  type: unknown,
  query: unknown,
  page: unknown
) {
  const input = readInput(type, query);
  if (typeof page !== "number" || !Number.isSafeInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new Error("Invalid page");
  }
  return discoverTitles(
    input.type,
    buildDiscoverQuery(input.type, input.filters, page, input.now)
  );
}

export interface ShufflePick {
  id: number;
  type: DiscoverType;
  title: string;
  overview: string;
  backdropPath: string | null;
  posterPath: string | null;
  year: string | null;
  rating: number;
}

function toPick(item: Movie | TVShow, type: DiscoverType): ShufflePick {
  const date = "release_date" in item ? item.release_date : item.first_air_date;
  return {
    id: item.id,
    type,
    title: "title" in item ? item.title : item.name,
    overview: item.overview,
    backdropPath: item.backdrop_path,
    posterPath: item.poster_path,
    year: date ? date.slice(0, 4) : null,
    rating: item.vote_average,
  };
}

const pickRandom = <T,>(items: T[]): T | null =>
  items.length ? items[Math.floor(Math.random() * items.length)] : null;

export async function shuffleAction(
  type: unknown,
  query: unknown,
  exclude: unknown
): Promise<ShufflePick | null> {
  const input = readInput(type, query);
  const excluded = new Set(
    (Array.isArray(exclude) ? exclude : [])
      .filter((id): id is number => Number.isSafeInteger(id))
      .slice(-MAX_EXCLUDED)
  );
  const fetchPage = (page: number) =>
    discoverTitles(
      input.type,
      buildDiscoverQuery(input.type, input.filters, page, input.now)
    );

  const first = await fetchPage(1);
  const lastPage = Math.min(first.total_pages, SHUFFLE_MAX_PAGE, MAX_PAGE);
  const page = lastPage > 1 ? 1 + Math.floor(Math.random() * lastPage) : 1;
  const results = page === 1 ? first.results : (await fetchPage(page)).results;

  const fresh = (items: (Movie | TVShow)[]) =>
    items.filter((item) => !excluded.has(item.id));
  const item =
    pickRandom(fresh(results)) ??
    pickRandom(fresh(first.results)) ??
    pickRandom(results);

  return item ? toPick(item, input.type) : null;
}
