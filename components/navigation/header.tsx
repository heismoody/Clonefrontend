"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { Home, LogOut, Search, User, X } from "lucide-react";
import { useSearch } from "@/lib/hooks/use-search";
import { getImageUrl } from "@/lib/tmdb/image";
import { MobileNav } from "@/components/navigation/mobile-nav";

const NAV_LINKS = [
  { label: "Home", href: "/", icon: Home, authRequired: false },
  { label: "Movies", href: "/movies", icon: null, authRequired: false },
  { label: "Shows", href: "/tv", icon: null, authRequired: false },
  { label: "My List", href: "/dashboard", icon: null, authRequired: true },
] as const;

const glassPill =
  "bg-black/40 backdrop-blur-xl border border-white/10 shadow-lg shadow-black/20";
const iconButton =
  "flex items-center justify-center h-9 w-9 rounded-full text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50";

export function Header() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { data: searchResults } = useSearch(searchQuery);

  const links = NAV_LINKS.filter((l) => !l.authRequired || session);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  function closeSearch() {
    setSearchOpen(false);
    setSearchQuery("");
    setShowResults(false);
  }

  const results = searchResults?.results.slice(0, 5) ?? [];

  return (
    <header className="sticky top-0 z-50 h-20">
      {/* Layers cross-fade so scrolling never shifts the page layout. */}
      <div
        aria-hidden
        className={`absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-transparent transition-opacity duration-300 ${
          scrolled ? "opacity-0" : "opacity-100"
        }`}
      />
      <div
        aria-hidden
        className={`absolute inset-0 bg-background/80 backdrop-blur-xl border-b border-white/[0.06] shadow-lg shadow-black/40 transition-opacity duration-300 ${
          scrolled ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`relative container mx-auto px-4 flex items-center justify-between gap-4 h-16 transition-transform duration-300 ${
          scrolled ? "translate-y-2" : "translate-y-4"
        }`}
      >
        <Link
          href="/"
          className="text-3xl md:text-[2rem] font-bold tracking-tight text-gradient shrink-0"
        >
          Watchflicks
        </Link>

        <div className="flex items-center gap-2 md:gap-3">
          <div
            className={`relative flex items-center gap-1 rounded-full p-1 ${glassPill}`}
          >
            {searchOpen ? (
              <div className="flex items-center">
                <Search className="ml-3 h-4 w-4 text-white/50 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search movies & shows…"
                  aria-label="Search movies and shows"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowResults(true);
                  }}
                  onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                  onBlur={() => setTimeout(() => setShowResults(false), 200)}
                  className="w-48 sm:w-72 h-9 bg-transparent px-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                />
                <button
                  onClick={closeSearch}
                  className={iconButton}
                  aria-label="Close search"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <nav className="hidden md:flex items-center gap-1">
                  {links.map(({ label, href, icon: Icon }) => {
                    const active = isActive(href);
                    return (
                      <Link
                        key={href}
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-2 h-9 px-5 rounded-full text-sm font-medium transition-colors ${
                          active
                            ? "bg-white text-black"
                            : "text-white/75 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        {Icon && <Icon className="h-4 w-4" />}
                        {label}
                      </Link>
                    );
                  })}
                </nav>
                <span
                  className="hidden md:block h-5 w-px bg-white/15 mx-1"
                  aria-hidden
                />
                <button
                  onClick={() => setSearchOpen(true)}
                  className={iconButton}
                  aria-label="Search"
                >
                  <Search className="h-[18px] w-[18px]" />
                </button>
              </>
            )}

            {searchOpen && showResults && results.length > 0 && (
              <div
                className={`absolute right-0 top-full mt-2 w-full min-w-72 max-h-96 overflow-y-auto rounded-2xl ${glassPill} bg-black/85`}
              >
                {results.map((result) => {
                  const title = "title" in result ? result.title : result.name;
                  const year =
                    "release_date" in result
                      ? result.release_date?.substring(0, 4)
                      : result.first_air_date?.substring(0, 4);
                  return (
                    <Link
                      key={result.id}
                      href={`/${result.media_type === "movie" ? "movies" : "tv"}/${result.id}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 p-3 hover:bg-white/5 transition-colors"
                    >
                      <img
                        src={getImageUrl(result.poster_path, "w500")}
                        alt={title}
                        className="w-10 h-14 object-cover rounded-md shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {title}
                        </p>
                        {year && (
                          <p className="text-xs text-white/40 mt-0.5">{year}</p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="relative hidden md:block" ref={menuRef}>
            {session ? (
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Account menu"
                aria-expanded={menuOpen}
                className={`flex items-center justify-center h-11 w-11 rounded-full text-sm font-semibold text-white hover:bg-white/10 transition-colors ${glassPill}`}
              >
                {session.user?.name?.[0]?.toUpperCase() ?? (
                  <User className="h-5 w-5" />
                )}
              </button>
            ) : (
              <Link
                href="/login"
                aria-label="Sign in"
                className={`flex items-center justify-center h-11 w-11 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors ${glassPill}`}
              >
                <User className="h-5 w-5" />
              </Link>
            )}

            {session && menuOpen && (
              <div
                className={`absolute right-0 top-full mt-2 w-52 overflow-hidden rounded-2xl ${glassPill} bg-black/85`}
              >
                <div className="px-4 py-3 border-b border-white/10">
                  <p className="text-sm font-medium text-white truncate">
                    {session.user?.name}
                  </p>
                  <p className="text-xs text-white/40 truncate">
                    {session.user?.email}
                  </p>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-white/80 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <User className="h-4 w-4" /> My List
                </Link>
                <button
                  onClick={() => signOut()}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-white/80 hover:bg-white/5 hover:text-white transition-colors"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            )}
          </div>

          <div className="md:hidden">
            <MobileNav />
          </div>
        </div>
      </div>
    </header>
  );
}
