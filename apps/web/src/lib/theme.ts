import { useSyncExternalStore } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "astraea-theme";
const listeners = new Set<() => void>();

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") {
      return raw;
    }
  } catch {
    // Ignore storage access failures in restricted environments
  }
  return "system";
}

let currentPreference: ThemePreference = readStoredPreference();

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === "system" ? getSystemTheme() : pref;
}

export function applyThemeToDocument(pref: ThemePreference = currentPreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }
  return resolved;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function setThemePreference(next: ThemePreference): void {
  currentPreference = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }
  applyThemeToDocument(next);
  emitChange();
}

export function toggleThemeMode(): void {
  const resolved = resolveTheme(currentPreference);
  setThemePreference(resolved === "dark" ? "light" : "dark");
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  let mediaQuery: MediaQueryList | null = null;
  const onMediaChange = () => {
    if (currentPreference === "system") {
      applyThemeToDocument("system");
      emitChange();
    }
  };

  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener?.("change", onMediaChange);
  }

  return () => {
    listeners.delete(listener);
    mediaQuery?.removeEventListener?.("change", onMediaChange);
  };
}

function getSnapshot(): ThemePreference {
  return currentPreference;
}

function getServerSnapshot(): ThemePreference {
  return "system";
}

// Ensure document class is synced immediately on module load
applyThemeToDocument(currentPreference);

export function useTheme(): {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
} {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const resolvedTheme = resolveTheme(theme);
  return {
    theme,
    resolvedTheme,
    setTheme: setThemePreference,
    toggleTheme: toggleThemeMode,
  };
}
