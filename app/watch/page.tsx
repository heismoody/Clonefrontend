import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/navigation/header";
import { WatchView } from "@/components/watch/watch-view";
import type { MediaSummary } from "@/components/watch/player-unavailable";
import { getMovieDetails, getTVDetails } from "@/lib/tmdb/client";
import {
  buildEmbedUrl,
  getEmbedBaseUrl,
  getPlayerStatus,
  type MediaType,
} from "@/lib/player/provider";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseInteger(value: string | string[] | undefined, min: number) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= min ? n : null;
}

async function getMediaSummary(
  type: MediaType,
  id: number
): Promise<MediaSummary | null> {
  try {
    if (type === "movie") {
      const movie = await getMovieDetails(id);
      return {
        title: movie.title,
        backdropPath: movie.backdrop_path,
        imdbId: movie.imdb_id || null,
      };
    }
    const show = await getTVDetails(id);
    return {
      title: show.name,
      backdropPath: show.backdrop_path,
      imdbId: show.external_ids?.imdb_id ?? null,
      seasons: (show.seasons ?? []).map((s) => ({
        season_number: s.season_number,
        episode_count: s.episode_count,
      })),
    };
  } catch {
    // Details only dress the page; never block playback on them.
    return null;
  }
}

export default async function WatchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const type = params.type;
  const id = parseInteger(params.id, 1);

  if ((type !== "movie" && type !== "tv") || id === null) notFound();

  // Season 0 is TMDB's "Specials".
  const season = type === "tv" ? parseInteger(params.season, 0) : null;
  const episode = type === "tv" ? parseInteger(params.episode, 1) : null;

  if (type === "tv" && (season === null || episode === null)) {
    redirect(`/tv/${id}`);
  }

  const baseUrl = getEmbedBaseUrl();
  const [media, status] = await Promise.all([
    getMediaSummary(type, id),
    getPlayerStatus(baseUrl),
  ]);

  const embedUrl =
    status.available && baseUrl
      ? buildEmbedUrl(baseUrl, {
          type,
          id,
          season: season ?? undefined,
          episode: episode ?? undefined,
        })
      : null;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      <main className="flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
            </div>
          }
        >
          <WatchView
            id={id}
            type={type}
            season={season ?? undefined}
            episode={episode ?? undefined}
            embedUrl={embedUrl}
            media={media}
          />
        </Suspense>
      </main>
    </div>
  );
}
