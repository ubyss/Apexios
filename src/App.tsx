import { useEffect, useState } from "react";
import type { AppView, Preferences } from "./types";
import { getThemeDefinition, resolveThemeId } from "./lib/themes";
import { useAppStore } from "./store/AppStore";
import { Onboarding } from "./components/Onboarding";
import { AppShell } from "./components/AppShell";
import { CollectionTree } from "./components/CollectionTree";
import { Dashboard } from "./components/Dashboard";
import { RequestWorkspace } from "./components/RequestWorkspace";
import { EnvironmentsView } from "./components/EnvironmentsView";
import { HistoryView } from "./components/HistoryView";
import { MocksView } from "./components/MocksView";
import { SettingsView } from "./components/SettingsView";
import { TitleBar } from "./components/TitleBar";

const FONT_STACKS: Record<Preferences["fontFamily"], string> = {
  "geist-mono": '"Geist Mono Variable", "Cascadia Code", monospace',
  inter: '"Inter Variable", "Segoe UI", sans-serif',
  poppins: '"Poppins", "Segoe UI", sans-serif',
  roboto: '"Roboto", "Segoe UI", sans-serif',
  "source-sans": '"Source Sans 3", "Segoe UI", sans-serif',
};

export function App() {
  const { state } = useAppStore();
  const [view, setView] = useState<AppView>("dashboard");

  useEffect(() => {
    const root = document.documentElement;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const resolved = resolveThemeId(state.preferences.theme, query.matches, state.preferences);
      const definition = getThemeDefinition(resolved);
      root.dataset.theme = resolved;
      root.dataset.themeScheme = definition.scheme;
    };
    applyTheme();
    query.addEventListener("change", applyTheme);
    return () => query.removeEventListener("change", applyTheme);
  }, [state.preferences.theme, state.preferences.lightPalette, state.preferences.darkPalette]);

  useEffect(() => {
    const root = document.documentElement;
    const bodySize = Number(state.preferences.fontSize);
    root.style.setProperty("--font-sans", FONT_STACKS[state.preferences.fontFamily]);
    root.style.setProperty("--mono", '"Geist Mono Variable", "Cascadia Code", monospace');
    root.style.setProperty("--font-size-caption", `${Math.max(12, bodySize - 4)}px`);
    root.style.setProperty("--font-size-body", `${bodySize}px`);
    root.style.setProperty("--font-size-title", `${bodySize + 8}px`);
  }, [state.preferences.fontFamily, state.preferences.fontSize]);

  if (!state.onboarded) return <div className="app-window"><TitleBar /><div className="app-window-content"><Onboarding /></div></div>;

  const content = {
    dashboard: <Dashboard navigate={setView} />,
    workspace: <RequestWorkspace />,
    history: <HistoryView navigate={setView} />,
    environments: <EnvironmentsView />,
    mocks: <MocksView />,
    settings: <SettingsView />,
  }[view];

  return <div className="app-window"><TitleBar /><div className="app-window-content"><AppShell view={view} onViewChange={setView} context={<CollectionTree onNavigate={() => setView("workspace")} />}>{content}</AppShell></div></div>;
}
