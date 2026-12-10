import { trpc } from "@/lib/trpc";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { startLogin } from "./const";
import "./index.css";

if ("serviceWorker" in navigator) {
  // Register push notifications service worker
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        // Auto-update SW if new version is found
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn("[SW] Push service worker registration failed:", err);
      });
  });
}

const QUERY_CACHE_STORAGE_KEY = "shamel_instant_cache_v1";
const QUERY_CACHE_MAX_AGE_MS = 1000 * 60 * 20; // 20 minutes
const CACHEABLE_ROOTS = new Set([
  "packages",
  "announcements",
  "paymentMethods",
  "auth",
  "wallet",
  "admin",
  "usersAdmin",
  "notifications",
  "topUp",
  "referrals",
  "userManager",
]);

function isCacheableQueryKey(queryKey: readonly unknown[]): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) return false;
  const first = queryKey[0];
  if (Array.isArray(first) && typeof first[0] === "string") {
    return CACHEABLE_ROOTS.has(first[0]);
  }
  return false;
}

function clearInstantCache() {
  try {
    localStorage.removeItem(QUERY_CACHE_STORAGE_KEY);
  } catch {}
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 25_000, // Treat fresh data as current for 25s so switching tabs is instant
      gcTime: 1000 * 60 * 30, // Keep cached queries in memory for 30 minutes
      retry: 1,
      refetchOnWindowFocus: true, // Quietly refreshes only when stale (> 25s), keeping cached data visible
    },
  },
});

// Hydrate cached data BEFORE first paint so returning to the app shows content immediately (0ms)
try {
  const rawCache = localStorage.getItem(QUERY_CACHE_STORAGE_KEY);
  if (rawCache) {
    const parsed = superjson.parse<{ savedAt: number; entries: Array<{ key: unknown[]; data: unknown; updatedAt: number }> }>(rawCache);
    if (parsed && Date.now() - parsed.savedAt < QUERY_CACHE_MAX_AGE_MS && Array.isArray(parsed.entries)) {
      for (const entry of parsed.entries) {
        if (Array.isArray(entry.key) && entry.data !== undefined) {
          queryClient.setQueryData(entry.key, entry.data, { updatedAt: entry.updatedAt || parsed.savedAt });
        }
      }
    } else {
      clearInstantCache();
    }
  }
} catch {
  clearInstantCache();
}

let persistCacheTimer: number | null = null;
function schedulePersistInstantCache() {
  if (typeof window === "undefined") return;
  if (persistCacheTimer !== null) return;
  persistCacheTimer = window.setTimeout(() => {
    persistCacheTimer = null;
    try {
      const queries = queryClient.getQueryCache().getAll();
      const entries: Array<{ key: unknown[]; data: unknown; updatedAt: number }> = [];
      for (const q of queries) {
        if (q.state.status === "success" && q.state.data !== undefined && isCacheableQueryKey(q.queryKey)) {
          entries.push({
            key: q.queryKey as unknown[],
            data: q.state.data,
            updatedAt: q.state.dataUpdatedAt || Date.now(),
          });
        }
      }
      if (entries.length > 0) {
        const serialized = superjson.stringify({ savedAt: Date.now(), entries });
        if (serialized.length < 450_000) {
          localStorage.setItem(QUERY_CACHE_STORAGE_KEY, serialized);
        }
      }
    } catch {
      // Ignore storage quota errors
    }
  }, 600);
}

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;
  if (!isUnauthorized) return;
  // Clear any corrupted tokens and cached private data on unauthenticated error
  try {
    sessionStorage.removeItem("auth_token");
    localStorage.removeItem("auth_token");
    clearInstantCache();
  } catch {}
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Query Error]", error);
  } else if (event.type === "updated" && event.action.type === "success") {
    if (isCacheableQueryKey(event.query.queryKey)) {
      schedulePersistInstantCache();
    }
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Mutation Error]", error);
  } else if (event.type === "updated" && event.action.type === "success") {
    const keyStr = JSON.stringify(event.mutation.options.mutationKey || "");
    if (keyStr.includes("logout") || keyStr.includes("login") || keyStr.includes("register")) {
      clearInstantCache();
    }
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      headers() {
        try {
          const directToken = localStorage.getItem("auth_token") || sessionStorage.getItem("auth_token");
          if (directToken && directToken.trim()) {
            return { Authorization: `Bearer ${directToken.trim()}` };
          }

          const raw = sessionStorage.getItem("manus-cookie") || localStorage.getItem("manus-cookie");
          if (raw) {
            const prefix = `${COOKIE_NAME}=`;
            const pair = raw.split(";").find(s => s.trim().startsWith(prefix));
            const token = pair ? pair.trim().slice(prefix.length) : raw;
            if (token && token.trim()) {
              return { Authorization: `Bearer ${token.trim()}` };
            }
          }
        } catch {
          // storage unavailable
        }
        return {};
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
