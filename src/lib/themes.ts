import type { Preferences, ThemePreference } from "../types";

export type ThemeId = Preferences["theme"];
export type ResolvedThemeId = Exclude<ThemeId, "system">;
export type ThemeScheme = "light" | "dark";
export type ThemeMode = "light" | "dark" | "system";

export type ThemeDefinition = {
  id: ResolvedThemeId;
  label: string;
  scheme: ThemeScheme;
  swatches: [string, string, string, string];
};

/** 6 light + 6 dark popular palettes (including Apexios defaults). */
export const THEME_DEFINITIONS: ThemeDefinition[] = [
  { id: "light", label: "Padrão", scheme: "light", swatches: ["#f4f4f3", "#ffffff", "#3478dc", "#262626"] },
  { id: "catppuccin-latte", label: "Catppuccin Latte", scheme: "light", swatches: ["#eff1f5", "#ffffff", "#1e66f5", "#4c4f69"] },
  { id: "github-light", label: "GitHub Light", scheme: "light", swatches: ["#f6f8fa", "#ffffff", "#0969da", "#1f2328"] },
  { id: "rose-pine-dawn", label: "Rosé Pine Dawn", scheme: "light", swatches: ["#faf4ed", "#fffaf3", "#907aa9", "#575279"] },
  { id: "solarized-light", label: "Solarized Light", scheme: "light", swatches: ["#fdf6e3", "#eee8d5", "#268bd2", "#657b83"] },
  { id: "lilypichu", label: "LilyPichu", scheme: "light", swatches: ["#fff0f5", "#ffffff", "#f472b6", "#5b3a4a"] },
  { id: "dark", label: "Padrão", scheme: "dark", swatches: ["#1e1f22", "#2c2d32", "#6b95d6", "#c9cad0"] },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha", scheme: "dark", swatches: ["#1e1e2e", "#313244", "#cba6f7", "#cdd6f4"] },
  { id: "nord", label: "Nord", scheme: "dark", swatches: ["#2e3440", "#3b4252", "#88c0d0", "#eceff4"] },
  { id: "rose-pine", label: "Rosé Pine", scheme: "dark", swatches: ["#191724", "#1f1d2e", "#ebbcba", "#e0def4"] },
  { id: "tokyo-night", label: "Tokyo Night", scheme: "dark", swatches: ["#1a1b26", "#24283b", "#7aa2f7", "#c0caf5"] },
  { id: "vencord", label: "Vencord", scheme: "dark", swatches: ["#1e1f22", "#2b2d31", "#5865f2", "#dbdee1"] },
];

const THEME_BY_ID = Object.fromEntries(THEME_DEFINITIONS.map((theme) => [theme.id, theme])) as Record<ResolvedThemeId, ThemeDefinition>;

export function resolveThemeId(theme: ThemeId, prefersDark: boolean): ResolvedThemeId {
  if (theme === "system") return prefersDark ? "dark" : "light";
  return theme;
}

export function getThemeDefinition(theme: ResolvedThemeId): ThemeDefinition {
  return THEME_BY_ID[theme];
}

export function isDarkScheme(theme: ThemeId, prefersDark = false): boolean {
  return getThemeDefinition(resolveThemeId(theme, prefersDark)).scheme === "dark";
}

export function getThemeMode(theme: ThemePreference): ThemeMode {
  if (theme === "system") return "system";
  return getThemeDefinition(theme).scheme;
}

export function getSchemeForMode(mode: ThemeMode, prefersDark: boolean): ThemeScheme {
  if (mode === "system") return prefersDark ? "dark" : "light";
  return mode;
}

export function getPalettesForScheme(scheme: ThemeScheme): ThemeDefinition[] {
  return THEME_DEFINITIONS.filter((theme) => theme.scheme === scheme);
}

export function getDefaultThemeForScheme(scheme: ThemeScheme): ResolvedThemeId {
  return scheme === "dark" ? "dark" : "light";
}

/** When switching mode, keep palette if it matches; otherwise fall back to default. */
export function themeForModeChange(
  current: ThemePreference,
  nextMode: ThemeMode,
  prefersDark: boolean,
): ThemePreference {
  if (nextMode === "system") return "system";
  if (current === "system") return getDefaultThemeForScheme(nextMode);
  const currentScheme = getThemeDefinition(current).scheme;
  if (currentScheme === nextMode) return current;
  return getDefaultThemeForScheme(nextMode);
}

export function isKnownTheme(theme: string): theme is ThemePreference {
  return theme === "system" || theme in THEME_BY_ID;
}
