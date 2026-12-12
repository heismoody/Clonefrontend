"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { ChipOption, DiscoverType } from "@/lib/discover/chips";
import {
  DEFAULT_FILTERS,
  LANGUAGES,
  LENGTH_OPTIONS,
  MIN_YEAR,
  RATED_OPTIONS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  type DiscoverFilters,
} from "@/lib/discover/filters";

interface FilterPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: DiscoverType;
  filters: DiscoverFilters;
  chipsByType: Record<DiscoverType, ChipOption[]>;
  allowTypeSwitch: boolean;
  onApply: (filters: DiscoverFilters, type: DiscoverType) => void;
}

export function FilterPanel(props: FilterPanelProps) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-white/10 bg-neutral-950 p-0 sm:max-w-md"
      >
        {/* Mounted per opening, so the draft always starts from the applied filters. */}
        {props.open && <PanelBody {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function PanelBody({
  type,
  filters,
  chipsByType,
  allowTypeSwitch,
  onApply,
  onOpenChange,
}: FilterPanelProps) {
  const [draftType, setDraftType] = useState(type);
  const [draft, setDraft] = useState(filters);
  const set = (patch: Partial<DiscoverFilters>) => setDraft((d) => ({ ...d, ...patch }));

  const switchType = (next: DiscoverType) => {
    const allowed = new Set(chipsByType[next].map((c) => c.slug));
    setDraftType(next);
    setDraft((d) => ({
      ...d,
      genres: d.genres.filter((g) => allowed.has(g)),
      rated: next === "movie" ? d.rated : null,
      status: next === "tv" ? d.status : null,
      miniseries: next === "tv" && d.miniseries,
    }));
  };

  const toggleGenre = (slug: string) =>
    set({
      genres: draft.genres.includes(slug)
        ? draft.genres.filter((g) => g !== slug)
        : [...draft.genres, slug].slice(-5),
    });

  const maxYear = new Date().getFullYear() + 1;
  const years = Array.from({ length: maxYear - MIN_YEAR + 1 }, (_, i) => maxYear - i);

  return (
    <>
      <SheetHeader className="border-b border-white/10 px-6 py-5 text-left">
        <SheetTitle className="text-xl">Filters</SheetTitle>
        <SheetDescription>Narrow down what to watch.</SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
        {allowTypeSwitch && (
          <Section title="Show me">
            <PillGroup
              label="Show me"
              options={[
                { value: "movie" as const, label: "Movies" },
                { value: "tv" as const, label: "Shows" },
              ]}
              value={draftType}
              onChange={(v) => v && switchType(v)}
              required
            />
          </Section>
        )}

        <Section title="Sort by">
          <PillGroup
            label="Sort by"
            options={SORT_OPTIONS}
            value={draft.sort}
            onChange={(v) => set({ sort: v ?? "popular" })}
            required
          />
        </Section>

        <Section
          title="Genres"
          hint={draft.genres.length > 1 ? "Titles must match every selected genre" : undefined}
        >
          <div className="flex flex-wrap gap-2" role="group" aria-label="Genres">
            {chipsByType[draftType].map((chip) => (
              <Pill
                key={chip.slug}
                active={draft.genres.includes(chip.slug)}
                onClick={() => toggleGenre(chip.slug)}
              >
                {chip.label}
              </Pill>
            ))}
          </div>
        </Section>

        <Section title="Release year">
          <div className="flex items-center gap-3">
            <YearSelect
              label="From year"
              value={draft.from}
              years={years}
              onChange={(from) => set({ from })}
            />
            <span className="text-sm text-white/40">to</span>
            <YearSelect
              label="To year"
              value={draft.to}
              years={years}
              onChange={(to) => set({ to })}
            />
          </div>
        </Section>

        <Section title="Rating">
          <PillGroup
            label="Minimum rating"
            options={RATING_OPTIONS.map((r) => ({ value: r, label: `${r}+ ★` }))}
            value={draft.rating}
            onChange={(rating) => set({ rating })}
          />
        </Section>

        <Section title="Original language">
          <select
            aria-label="Original language"
            value={draft.lang ?? ""}
            onChange={(e) => set({ lang: e.target.value || null })}
            className={selectClass}
          >
            <option value="">Any language</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </Section>

        <Section title={draftType === "movie" ? "Length" : "Episode length"}>
          <PillGroup
            label="Length"
            options={LENGTH_OPTIONS[draftType]}
            value={draft.length}
            onChange={(length) => set({ length })}
          />
        </Section>

        {draftType === "movie" ? (
          <Section title="Age rating" hint="US ratings">
            <PillGroup
              label="Age rating"
              options={RATED_OPTIONS}
              value={draft.rated}
              onChange={(rated) => set({ rated })}
            />
          </Section>
        ) : (
          <Section title="Series">
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((o) => (
                <Pill
                  key={o.value}
                  active={draft.status === o.value}
                  onClick={() => set({ status: draft.status === o.value ? null : o.value })}
                >
                  {o.label}
                </Pill>
              ))}
              <Pill
                active={draft.miniseries}
                onClick={() => set({ miniseries: !draft.miniseries })}
              >
                Miniseries
              </Pill>
            </div>
          </Section>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-white/10 px-6 py-4">
        <button
          type="button"
          onClick={() => setDraft(DEFAULT_FILTERS)}
          className="h-11 rounded-full px-5 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => {
            onApply(draft, draftType);
            onOpenChange(false);
          }}
          className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-black transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950"
        >
          Show results
        </button>
      </div>
    </>
  );
}

const selectClass =
  "h-11 w-full rounded-xl border border-white/10 bg-neutral-900 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/40";

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/50">
          {title}
        </h3>
        {hint && <span className="text-xs text-white/40">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
        active
          ? "border-white bg-white text-black"
          : "border-white/15 text-white/75 hover:border-white/30 hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

/** Single choice; clicking the selected option clears it unless `required`. */
function PillGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  required = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  required?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <Pill
          key={String(o.value)}
          active={value === o.value}
          onClick={() => onChange(value === o.value && !required ? null : o.value)}
        >
          {o.label}
        </Pill>
      ))}
    </div>
  );
}

function YearSelect({
  label,
  value,
  years,
  onChange,
}: {
  label: string;
  value: number | null;
  years: number[];
  onChange: (year: number | null) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className={selectClass}
    >
      <option value="">Any</option>
      {years.map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  );
}
