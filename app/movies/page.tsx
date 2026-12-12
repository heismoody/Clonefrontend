import { Fragment } from "react";
import type { Metadata } from "next";
import { Header } from "@/components/navigation/header";
import { MediaCard } from "@/components/media/media-card";
import { DiscoverSection } from "@/components/discover/discover-section";
import { AdBanner } from "@/components/ads/ad-banner";
import { hasFilterParams, NOINDEX_FILTERED } from "@/lib/discover/filters";
import {
  getPopularMovies,
  getTopRatedMovies,
  getTrendingMovies,
} from "@/lib/tmdb/client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return {
    title: "Movies",
    description:
      "Browse trending, top rated and popular movies to stream and download in HD on Watchflicks.",
    ...(hasFilterParams(await searchParams) && { robots: NOINDEX_FILTERED }),
  };
}

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, trending, topRated, popular] = await Promise.all([
    searchParams,
    getTrendingMovies(),
    getTopRatedMovies(),
    getPopularMovies(),
  ]);

  const sections = [
    { title: "Trending Today", items: trending.results },
    { title: "Top Rated Movies", items: topRated.results },
    { title: "Popular Downloads", items: popular.results },
  ];

  return (
    <>
      <Header />
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 pt-6 pb-16">
          <DiscoverSection searchParams={params} fixedType="movie">
            <div className="space-y-12">
              {sections.map(({ title, items }, index) => (
                <Fragment key={title}>
                  {index === 1 && <AdBanner />}
                  <section>
                    <h2 className="text-2xl font-bold mb-6">{title}</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                      {items.slice(0, 10).map((movie) => (
                        <MediaCard key={movie.id} item={movie} mediaType="movie" />
                      ))}
                    </div>
                  </section>
                </Fragment>
              ))}
            </div>
          </DiscoverSection>
        </div>
      </main>
    </>
  );
}
