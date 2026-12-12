import { chipsFor, type DiscoverType } from "@/lib/discover/chips";
import {
  isFiltered,
  parseFilters,
  parseType,
  serializeFilters,
} from "@/lib/discover/filters";
import { discoverHeading, loadDiscoverPage } from "@/lib/discover/server";
import { DiscoverContent, DiscoverProvider } from "./discover-provider";
import { DiscoverResults } from "./discover-results";
import { FilterBar } from "./filter-bar";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Filter bar plus whatever sits below it: the page's own sections when no
 * filter is applied (`children`), otherwise the matching results.
 */
export async function DiscoverSection({
  searchParams,
  fixedType,
  children,
}: {
  searchParams: SearchParams;
  /** Movies and Shows pages fix the type; Home lets visitors switch. */
  fixedType?: DiscoverType;
  children: React.ReactNode;
}) {
  const now = new Date();
  const allowTypeSwitch = !fixedType;
  const type = fixedType ?? parseType(searchParams);
  const filters = parseFilters(searchParams, type, now);
  const showResults = isFiltered(filters) || (allowTypeSwitch && type === "tv");
  const initial = showResults ? await loadDiscoverPage(type, filters, now) : null;

  return (
    <DiscoverProvider>
      <FilterBar
        type={type}
        filters={filters}
        chipsByType={{ movie: chipsFor("movie", now), tv: chipsFor("tv", now) }}
        allowTypeSwitch={allowTypeSwitch}
      />
      <div className="mt-10">
        <DiscoverContent>
          {showResults ? (
            <DiscoverResults
              type={type}
              query={serializeFilters(filters)}
              clearQuery={allowTypeSwitch && type === "tv" ? "type=tv" : ""}
              heading={discoverHeading(type, filters, now)}
              initial={initial}
            />
          ) : (
            children
          )}
        </DiscoverContent>
      </div>
    </DiscoverProvider>
  );
}
