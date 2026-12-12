"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Shuffle, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChipOption, DiscoverType } from "@/lib/discover/chips";
import {
  panelFilterCount,
  serializeFilters,
  type DiscoverFilters,
} from "@/lib/discover/filters";
import { useDiscover } from "./discover-provider";
import { FilterPanel } from "./filter-panel";
import { ShuffleModal } from "./shuffle-modal";

export interface FilterBarProps {
  type: DiscoverType;
  filters: DiscoverFilters;
  chipsByType: Record<DiscoverType, ChipOption[]>;
  /** Home lets visitors switch between movies and shows. */
  allowTypeSwitch?: boolean;
}

/** Height of the sticky header plus a little air, in px. */
const STICKY_OFFSET = 96;

export function filterQuery(
  filters: DiscoverFilters,
  type: DiscoverType,
  allowTypeSwitch: boolean
) {
  return serializeFilters(filters, allowTypeSwitch && type === "tv" ? "tv" : undefined);
}

export function FilterBar({
  type,
  filters,
  chipsByType,
  allowTypeSwitch = false,
}: FilterBarProps) {
  const { navigate } = useDiscover();
  const anchorRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });
  const [panelOpen, setPanelOpen] = useState(false);
  const [shuffleOpen, setShuffleOpen] = useState(false);

  const chips = chipsByType[type];
  const panelCount = panelFilterCount(filters);

  const apply = (next: DiscoverFilters, nextType: DiscoverType = type) => {
    // Bring the bar to the top so the new results start in view: down from the
    // hero on Home, or back up when the visitor was deep in the results.
    const anchor = anchorRef.current;
    if (anchor) {
      const offset = anchor.getBoundingClientRect().top - STICKY_OFFSET;
      if (Math.abs(offset) > 24) {
        window.scrollTo({
          top: window.scrollY + offset,
          behavior: offset > 0 ? "smooth" : "instant",
        });
      }
    }
    navigate(filterQuery(next, nextType, allowTypeSwitch));
  };

  const selectChip = (slug: string | null) => {
    const isOnlySelection = filters.genres.length === 1 && filters.genres[0] === slug;
    apply({ ...filters, genres: slug && !isOnlySelection ? [slug] : [] });
  };

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setEdges({
      atStart: el.scrollLeft <= 4,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEdges, chips]);

  // Show the selected chip when the page opens with a filter already applied.
  useEffect(() => {
    const el = scrollerRef.current;
    const active = el?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (el && active) {
      el.scrollLeft = active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2;
    }
    // Only on first render: later changes come from clicks already in view.
  }, []);

  const scrollChips = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    el?.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: "smooth" });
  };

  const fade = `linear-gradient(to right, ${edges.atStart ? "black" : "transparent"}, black 40px, black calc(100% - 40px), ${edges.atEnd ? "black" : "transparent"})`;

  return (
    <>
      <div ref={anchorRef} aria-hidden />
      <div className="sticky top-[5.25rem] z-40">
        <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/55 p-1 shadow-xl shadow-black/30 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            aria-label={panelCount ? `Filters, ${panelCount} applied` : "Filters"}
            className="relative flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
            {panelCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">
                {panelCount}
              </span>
            )}
          </button>

          <span className="h-5 w-px shrink-0 bg-white/15" aria-hidden />

          {!edges.atStart && (
            <button
              type="button"
              onClick={() => scrollChips(-1)}
              aria-label="Scroll genres left"
              className="hidden h-9 w-8 shrink-0 items-center justify-center rounded-full text-white/70 hover:text-white sm:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          <div
            ref={scrollerRef}
            onScroll={updateEdges}
            role="group"
            aria-label="Genres"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-smooth scrollbar-hide"
            style={{ maskImage: fade, WebkitMaskImage: fade }}
          >
            {[{ slug: null, label: "All" }, ...chips].map((chip) => {
              const active =
                chip.slug === null
                  ? filters.genres.length === 0
                  : filters.genres.includes(chip.slug);
              return (
                <button
                  key={chip.slug ?? "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectChip(chip.slug)}
                  className={cn(
                    "h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60",
                    active
                      ? "bg-white text-black"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {!edges.atEnd && (
            <button
              type="button"
              onClick={() => scrollChips(1)}
              aria-label="Scroll genres right"
              className="hidden h-9 w-8 shrink-0 items-center justify-center rounded-full text-white/70 hover:text-white sm:flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <span className="h-5 w-px shrink-0 bg-white/15" aria-hidden />

          <button
            type="button"
            onClick={() => setShuffleOpen(true)}
            aria-label="Shuffle: pick a random title"
            title="Shuffle"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <Shuffle className="h-4 w-4" />
          </button>
        </div>
      </div>

      <FilterPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        type={type}
        filters={filters}
        chipsByType={chipsByType}
        allowTypeSwitch={allowTypeSwitch}
        onApply={apply}
      />
      <ShuffleModal
        open={shuffleOpen}
        onOpenChange={setShuffleOpen}
        type={type}
        query={serializeFilters(filters)}
      />
    </>
  );
}
