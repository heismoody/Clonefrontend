/**
 * Vidbolt embed player: URL building and availability checks.
 * https://vidbolt.pro/#docs
 *
 * Server-only. The provider base URL comes from PLAYER_EMBED_BASE_URL
 * (no NEXT_PUBLIC_ prefix), so it is never bundled into client code and can
 * be swapped, or emptied to switch playback off, without a code change.
 *
 * URL formats (Vidbolt API):
 *   Movie:  /movie/{tmdb_id}
 *   TV:     /tv/{tmdb_id}/{season}/{episode}
 */

export type MediaType = "movie" | "tv";

export type PlayerUnavailableReason =
  | "not-configured" // PLAYER_EMBED_BASE_URL missing or invalid
  | "unreachable"; // DNS/network failure, timeout or 5xx

export type PlayerStatus =
  | { available: true }
  | { available: false; reason: PlayerUnavailableReason };

export interface EmbedTarget {
  type: MediaType;
  id: number;
  season?: number;
  episode?: number;
}

const CHECK_TIMEOUT_MS = 4_000;
/** One upstream check per 5 minutes, shared by every viewer. */
const CHECK_REVALIDATE_SECONDS = 300;

export function getEmbedBaseUrl(): string | null {
  const raw = process.env.PLAYER_EMBED_BASE_URL?.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Builds a Vidbolt embed URL.
 *
 * Query params applied:
 *   theme      — matches the app's primary red (#e50914)
 *   autoPlay   — start on load
 *   hideServer — hide the server picker (cleaner UI)
 */
export function buildEmbedUrl(baseUrl: string, target: EmbedTarget): string {
  let path: string;

  if (target.type === "movie") {
    path = `/movie/${target.id}`;
  } else {
    // TV: /tv/{tmdb_id}/{season}/{episode}
    path = `/tv/${target.id}/${target.season}/${target.episode}`;
  }

  const url = new URL(`${baseUrl}${path}`);
  url.searchParams.set("theme", "e50914");
  url.searchParams.set("autoPlay", "true");
  url.searchParams.set("hideServer", "true");

  return url.toString();
}

/**
 * Checks that the provider host is reachable.
 *
 * Errs towards "available": Vidbolt uses Cloudflare and returns 403 to
 * server-side clients (bot protection), but the browser loads it fine.
 * Only a 5xx or a network-level failure marks the player as down.
 */
export async function getPlayerStatus(
  baseUrl: string | null
): Promise<PlayerStatus> {
  if (!baseUrl) return { available: false, reason: "not-configured" };

  try {
    const response = await fetch(new URL(baseUrl).origin, {
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      next: { revalidate: CHECK_REVALIDATE_SECONDS },
    });

    // 4xx (including Cloudflare's 403) = host is up, browser will load it.
    // Only 5xx = server-side failure.
    if (response.status >= 500) {
      return { available: false, reason: "unreachable" };
    }

    return { available: true };
  } catch {
    return { available: false, reason: "unreachable" };
  }
}
