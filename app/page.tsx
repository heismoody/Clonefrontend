import type { Metadata } from "next";
import { Header } from "@/components/navigation/header";
import { hasFilterParams, NOINDEX_FILTERED } from "@/lib/discover/filters";
import { MediaCard } from "@/components/media/media-card";
import { HeroCarousel } from "@/components/media/hero-carousel";
import { ContinueWatching } from "@/components/media/continue-watching";
import { DiscoverSection } from "@/components/discover/discover-section";
import { AdBanner } from "@/components/ads/ad-banner";
import {
  getPopularMovies,
  getNowPlayingMovies,
  getUpcomingMovies,
} from "@/lib/tmdb/client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return hasFilterParams(await searchParams) ? { robots: NOINDEX_FILTERED } : {};
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, popular, nowPlaying, upcoming] = await Promise.all([
    searchParams,
    getPopularMovies(),
    getNowPlayingMovies(),
    getUpcomingMovies(),
  ]);

  return (
    <>
      <Header />
      <main className="min-h-screen bg-background -mt-20">
        <HeroCarousel movies={popular.results} />

        <div className="container mx-auto px-4 pb-16">
          <DiscoverSection searchParams={params}>
            <div className="space-y-12">
              <ContinueWatching />
              {/* Popular Movies*/}
              <section>
                <h2 className="text-2xl font-bold mb-6">Popular Downloads</h2>
                <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
                  {popular.results.slice(0, 12).map((movie) => (
                    <MediaCard key={movie.id} item={movie} mediaType="movie" />
                  ))}
                </div>
              </section>

              <AdBanner />

              {/* Now Playing */}
              <section>
                <h2 className="text-2xl font-bold mb-6">Now Playing</h2>
                <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
                  {nowPlaying.results.slice(0, 12).map((movie) => (
                    <MediaCard key={movie.id} item={movie} mediaType="movie" />
                  ))}
                </div>
              </section>

              {/* Upcoming */}
              <section>
                <h2 className="text-2xl font-bold mb-6">Upcoming Movies</h2>
                <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
                  {upcoming.results.slice(0, 12).map((movie) => (
                    <MediaCard key={movie.id} item={movie} mediaType="movie" />
                  ))}
                </div>
              </section>
            </div>
          </DiscoverSection>
        </div>
      </main>
    </>
  );
}
