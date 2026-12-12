import { notFound } from "next/navigation";
import { TMDBError } from "./client";

/** Strict route-param parsing: "123abc", "-5" and unsafe integers are rejected. */
export function parseTmdbId(value: string, min = 1): number | null {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= min ? n : null;
}

/** Turns TMDB's "not found" into the app's 404 page instead of a 500. */
export async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof TMDBError && error.httpStatus === 404) notFound();
    throw error;
  }
}
