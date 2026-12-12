"use client";

import { createContext, useCallback, useContext, useMemo, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface DiscoverContextValue {
  isPending: boolean;
  /** Replace the page's filters; the server renders the new results. */
  navigate: (query: string) => void;
}

const DiscoverContext = createContext<DiscoverContextValue | null>(null);

export function DiscoverProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const navigate = useCallback(
    (query: string) =>
      startTransition(() =>
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
      ),
    [router, pathname]
  );

  const value = useMemo(() => ({ isPending, navigate }), [isPending, navigate]);
  return <DiscoverContext.Provider value={value}>{children}</DiscoverContext.Provider>;
}

export function useDiscover(): DiscoverContextValue {
  const value = useContext(DiscoverContext);
  if (!value) throw new Error("useDiscover must be used inside DiscoverProvider");
  return value;
}

/** Fades whatever is below the bar while new results load. */
export function DiscoverContent({ children }: { children: React.ReactNode }) {
  const { isPending } = useDiscover();
  return (
    <div
      aria-busy={isPending}
      className={cn(
        "transition-opacity duration-200",
        isPending && "pointer-events-none opacity-50"
      )}
    >
      {children}
    </div>
  );
}
