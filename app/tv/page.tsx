import { Fragment } from "react";
import type { Metadata } from "next";
import { Header } from "@/components/navigation/header";
import { hasFilterParams, NOINDEX_FILTERED } from "@/lib/discover/filters";
import { MediaCard } from "@/components/media/media-card";
import { DiscoverSection } from "@/components/discover/discover-section";
import { AdBanner } from "@/components/ads/ad-banner";
import {
  getPopularTVShows,
  getTopRatedTVShows,
  getTrendingTVShows,
} from "@/lib/tmdb/client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return hasFilterParams(await searchParams) ? { robots: NOINDEX_FILTERED } : {};
}

export default async function TVShowsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, popular, topRated, trending] = await Promise.all([
    searchParams,
    getPopularTVShows(),
    getTopRatedTVShows(),
    getTrendingTVShows(),
  ]);

  const sections = [
    { title: "Top Rated TV Shows", items: topRated.results },
    { title: "Trending Today", items: trending.results },
    { title: "Popular Downloads", items: popular.results },
  ];

  return (
    <>
      <Header />
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 pt-6 pb-16">
          <DiscoverSection searchParams={params} fixedType="tv">
            <div className="space-y-12">
              {sections.map(({ title, items }, index) => (
                <Fragment key={title}>
                  {index === 1 && <AdBanner />}
                  <section>
                    <h2 className="text-2xl font-bold mb-6">{title}</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                      {items.slice(0, 10).map((show) => (
                        <MediaCard key={show.id} item={show} mediaType="tv" />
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
