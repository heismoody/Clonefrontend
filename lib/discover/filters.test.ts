import { describe, expect, it } from "vitest";
import { chipsFor } from "./chips";
import {
  buildDiscoverQuery,
  DEFAULT_FILTERS,
  hasFilterParams,
  isFiltered,
  panelFilterCount,
  parseFilters,
  serializeFilters,
  type DiscoverFilters,
} from "./filters";

const JUNE = new Date("2026-06-15T12:00:00Z");
const DECEMBER = new Date("2026-12-11T12:00:00Z");

const filters = (overrides: Partial<DiscoverFilters>): DiscoverFilters => ({
  ...DEFAULT_FILTERS,
  ...overrides,
});

const query = (...args: Parameters<typeof buildDiscoverQuery>) =>
  Object.fromEntries(buildDiscoverQuery(...args));

describe("chipsFor", () => {
  it("hides chips with no TV equivalent on shows", () => {
    const tv = chipsFor("tv", JUNE).map((c) => c.slug);
    expect(tv).toContain("horror");
    expect(tv).not.toContain("romance");
    expect(chipsFor("movie", JUNE).map((c) => c.slug)).not.toContain("kids");
  });

  it("offers the Christmas chip in December only", () => {
    expect(chipsFor("movie", JUNE).map((c) => c.slug)).not.toContain("christmas");
    expect(chipsFor("movie", DECEMBER).map((c) => c.slug)).toContain("christmas");
  });
});

describe("parseFilters", () => {
  it("drops unknown or hostile values", () => {
    const parsed = parseFilters(
      {
        genre: "action,<script>,romance,action",
        sort: "drop table",
        rating: "11",
        lang: "xx",
        rated: "nc17",
        from: "1800",
        page: "999",
      },
      "tv",
      JUNE
    );
    expect(parsed).toEqual(filters({ genres: ["action"] }));
  });

  it("swaps a reversed year range", () => {
    const parsed = parseFilters({ from: "2020", to: "2010" }, "movie", JUNE);
    expect([parsed.from, parsed.to]).toEqual([2010, 2020]);
  });

  it("keeps type-specific filters only for their type", () => {
    const params = { rated: "pg13", status: "ended", mini: "1" };
    expect(parseFilters(params, "movie", JUNE)).toMatchObject({
      rated: "pg13",
      status: null,
      miniseries: false,
    });
    expect(parseFilters(params, "tv", JUNE)).toMatchObject({
      rated: null,
      status: "ended",
      miniseries: true,
    });
  });

  it("round-trips through the URL", () => {
    const f = filters({ genres: ["horror", "comedy"], sort: "top", from: 2010, rating: 7, lang: "ko" });
    expect(parseFilters(new URLSearchParams(serializeFilters(f)), "movie", JUNE)).toEqual(f);
  });
});

describe("buildDiscoverQuery", () => {
  it("uses keywords for TV genres TMDB lacks, combined with AND", () => {
    const q = query("tv", filters({ genres: ["horror", "comedy"] }), 1, JUNE);
    expect(q.with_genres).toBe("35");
    expect(q.with_keywords).toBe("315058");
  });

  it("maps shared chips to each type's genre IDs", () => {
    expect(query("movie", filters({ genres: ["action"] }), 1, JUNE).with_genres).toBe("28");
    expect(query("tv", filters({ genres: ["action"] }), 1, JUNE).with_genres).toBe("10759");
  });

  it("needs enough votes for top rated so obscure titles do not lead", () => {
    const q = query("movie", filters({ sort: "top" }), 1, JUNE);
    expect(q).toMatchObject({ sort_by: "vote_average.desc", "vote_count.gte": "300" });
  });

  it("limits newest movies to home releases up to today", () => {
    const q = query("movie", filters({ sort: "newest" }), 1, JUNE);
    expect(q).toMatchObject({
      sort_by: "primary_release_date.desc",
      with_release_type: "4|5",
      region: "US",
      "release_date.lte": "2026-06-15",
    });
  });

  it("keeps the earlier end date when newest meets a year range", () => {
    const q = query("tv", filters({ sort: "newest", to: 2030 }), 1, JUNE);
    expect(q["first_air_date.lte"]).toBe("2026-06-15");
  });

  it("lists age ratings explicitly so unrated titles are excluded", () => {
    const q = query("movie", filters({ rated: "pg" }), 1, JUNE);
    expect(q).toMatchObject({ certification: "G|PG", certification_country: "US" });
    expect(q["certification.lte"]).toBeUndefined();
  });

  it("applies TV status and miniseries", () => {
    const q = query("tv", filters({ status: "ended", miniseries: true }), 1, JUNE);
    expect(q).toMatchObject({ with_status: "3", with_type: "2" });
  });

  it("lets an explicit language override a chip's language", () => {
    expect(query("tv", filters({ genres: ["anime"] }), 1, JUNE).with_original_language).toBe("ja");
    expect(
      query("tv", filters({ genres: ["anime"], lang: "ko" }), 1, JUNE).with_original_language
    ).toBe("ko");
  });

  it("keeps the page within TMDB's 1–500 range", () => {
    expect(query("movie", DEFAULT_FILTERS, 900, JUNE).page).toBe("500");
    expect(query("movie", DEFAULT_FILTERS, 0, JUNE).page).toBe("1");
  });

  it("never sends adult titles", () => {
    expect(query("movie", DEFAULT_FILTERS, 1, JUNE).include_adult).toBe("false");
  });
});

describe("hasFilterParams", () => {
  it("flags any filter URL for noindex, even with invalid values", () => {
    expect(hasFilterParams({})).toBe(false);
    expect(hasFilterParams({ utm_source: "x" })).toBe(false);
    expect(hasFilterParams({ genre: "nonsense" })).toBe(true);
    expect(hasFilterParams(new URLSearchParams("type=tv"))).toBe(true);
  });
});

describe("filter state", () => {
  it("counts panel filters for the badge", () => {
    expect(isFiltered(DEFAULT_FILTERS)).toBe(false);
    expect(panelFilterCount(filters({ genres: ["action"] }))).toBe(0);
    expect(panelFilterCount(filters({ sort: "top", from: 2000, to: 2010, lang: "ko" }))).toBe(3);
  });
});
