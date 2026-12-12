"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SearchX, WifiOff } from "lucide-react";
import { MediaCard } from "@/components/media/media-card";
import { discoverPageAction } from "@/app/actions/discover";
import type { DiscoverType } from "@/lib/discover/chips";
import { MAX_PAGE } from "@/lib/discover/filters";
import type { Movie, TMDBResponse, TVShow } from "@/lib/tmdb/types";
import { useDiscover } from "./discover-provider";

interface DiscoverResultsProps {
  type: DiscoverType;
  /** Serialized filters; the cache key for this result set. */
  query: string;
  /** Query that clears every filter (keeps the Movies/Shows choice on Home). */
  clearQuery: string;
  heading: { title: string; sortLabel: string };
  initial: TMDBResponse<Movie | TVShow> | null;
}

const numberFormat = new Intl.NumberFormat("en-US");

export function DiscoverResults(props: DiscoverResultsProps) {
  if (!props.initial) return <LoadError />;
  // Keyed so a new filter set starts with its own server-rendered first page.
  return (
    <ResultsGrid key={`${props.type}?${props.query}`} {...props} initial={props.initial} />
  );
}

function ResultsGrid({
  type,
  query,
  clearQuery,
  heading,
  initial,
}: DiscoverResultsProps & { initial: TMDBResponse<Movie | TVShow> }) {
  const { navigate } = useDiscover();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useInfiniteQuery({
      queryKey: ["discover", type, query],
      queryFn: ({ pageParam }) => discoverPageAction(type, query, pageParam),
      initialPageParam: 1,
      initialData: { pages: [initial], pageParams: [1] },
      getNextPageParam: (last) =>
        last.page < Math.min(last.total_pages, MAX_PAGE) ? last.page + 1 : undefined,
      staleTime: 5 * 60_000,
    });

  // Popularity shifts between requests can repeat a title across pages.
  const seen = new Set<number>();
  const items = data.pages
    .flatMap((p) => p.results)
    .filter((item) => !seen.has(item.id) && seen.add(item.id));

  const total = initial.total_results;
  // TMDB caps reported totals and serves at most 500 pages of 20.
  const totalLabel =
    total > MAX_PAGE * 20 ? `${numberFormat.format(MAX_PAGE * 20)}+` : numberFormat.format(total);

  return (
    <section aria-labelledby="discover-heading">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="discover-heading" className="text-2xl font-bold first-letter:uppercase">
          {heading.title}
        </h2>
        {total > 0 && (
          <p className="text-sm text-muted-foreground">
            {heading.sortLabel} · {totalLabel} titles
          </p>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/5 bg-white/[0.02] px-6 py-20 text-center">
          <SearchX className="mb-4 h-10 w-10 text-white/25" />
          <p className="text-lg font-semibold">No titles match these filters</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Try removing a genre or widening the year range.
          </p>
          <button
            type="button"
            onClick={() => navigate(clearQuery)}
            className="mt-6 h-11 rounded-full bg-white px-6 text-sm font-semibold text-black transition-colors hover:bg-white/90"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4 md:grid-cols-5 lg:grid-cols-6">
            {items.map((item) => (
              <MediaCard key={item.id} item={item} mediaType={type} />
            ))}
          </div>

          {(hasNextPage || isFetchNextPageError) && (
            <div className="mt-10 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-8 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-60"
              >
                {isFetchingNextPage && (
                  <span className="h-4 w-4 rounded-full border-2 border-white/20 border-t-white motion-safe:animate-spin" />
                )}
                {isFetchingNextPage ? "Loading…" : isFetchNextPageError ? "Try again" : "Load more"}
              </button>
              {isFetchNextPageError && (
                <p className="text-sm text-muted-foreground" role="alert">
                  Couldn&apos;t load more titles.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function LoadError() {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-white/5 bg-white/[0.02] px-6 py-20 text-center"
    >
      <WifiOff className="mb-4 h-10 w-10 text-white/25" />
      <p className="text-lg font-semibold">Couldn&apos;t load titles</p>
      <p className="mt-1 text-sm text-muted-foreground">
        The movie database didn&apos;t respond. Please try again.
      </p>
      <button
        type="button"
        onClick={() => startRetry(() => router.refresh())}
        disabled={isRetrying}
        className="mt-6 h-11 rounded-full bg-white px-6 text-sm font-semibold text-black transition-colors hover:bg-white/90 disabled:opacity-60"
      >
        {isRetrying ? "Retrying…" : "Retry"}
      </button>
    </div>
  );
}
