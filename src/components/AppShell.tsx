import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Clock3, Database, House, Import, Monitor, Moon, Search, Settings, Sun } from "lucide-react";
import type { AppView } from "../types";
import { getThemeMode, themeForModeChange, type ThemeMode } from "../lib/themes";
import { useAppStore } from "../store/AppStore";
import { ImportDialog } from "./ImportDialog";
import { CommandPalette } from "./CommandPalette";

const THEME_MODES: Array<{ mode: ThemeMode; label: string; icon: typeof Sun }> = [
  { mode: "light", label: "Claro", icon: Sun },
  { mode: "dark", label: "Escuro", icon: Moon },
  { mode: "system", label: "Sistema", icon: Monitor },
];

function subscribeScheme(onChange: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function AppShell({ view, onViewChange, context, children }: { view: AppView; onViewChange: (view: AppView) => void; context: ReactNode; children: ReactNode }) {
  const { state, updatePreferences, persistenceStatus } = useAppStore();
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const prefersDark = useSyncExternalStore(subscribeScheme, () => window.matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  const themeMode = getThemeMode(state.preferences.theme);
  const shortcut = /Mac/.test(navigator.userAgent) ? "⌘ K" : "Ctrl K";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="desktop-canvas">
      <div className="app-frame modern-shell">
        <aside className="workspace-sidebar" aria-label="Navegação e coleções">
          <button className="workspace-search" onClick={() => setIsSearchOpen(true)}><Search size={15} /><span>Buscar e navegar</span><kbd>{shortcut}</kbd></button>
          <nav className="workspace-nav" aria-label="Navegação principal">
            <button type="button" className={view === "dashboard" ? "is-active" : ""} onClick={() => onViewChange("dashboard")} aria-current={view === "dashboard" ? "page" : undefined}><House size={17} strokeWidth={1.7} /><span>Visão geral</span></button>
          </nav>
          <div className="context-content workspace-tree">{context}</div>
          <div className="workspace-sidebar-footer">
            <div className="sidebar-footer-actions">
              <button type="button" className="sidebar-import-button" onClick={() => setIsImportOpen(true)}><Import size={16} /><span>Importar coleção</span></button>
              <button type="button" className="sidebar-footer-icon" aria-label="Histórico" title="Histórico" aria-current={view === "history" ? "page" : undefined} onClick={() => onViewChange("history")}><Clock3 size={17} strokeWidth={1.7} /></button>
              <button type="button" className="sidebar-footer-icon" aria-label="Configurações" title="Configurações" aria-current={view === "settings" ? "page" : undefined} onClick={() => onViewChange("settings")}><Settings size={17} strokeWidth={1.7} /></button>
            </div>
            <div className="sidebar-theme-picker" role="group" aria-label="Modo de aparência" style={{ "--theme-index": THEME_MODES.findIndex(({ mode }) => mode === themeMode) } as CSSProperties}>
              <span className="sidebar-theme-indicator" aria-hidden="true" />
              {THEME_MODES.map(({ mode, label, icon: Icon }) => (
                <button key={mode} type="button" aria-label={label} title={label} aria-pressed={themeMode === mode} onClick={() => updatePreferences({ theme: themeForModeChange(state.preferences.theme, mode, prefersDark, state.preferences) })}>
                  <Icon size={16} strokeWidth={1.7} />
                </button>
              ))}
            </div>
            <div className={`local-save-status ${persistenceStatus === "error" ? "has-error" : ""}`} role="status"><Database size={12} /><span>{persistenceStatus === "saving" ? "Salvando alterações…" : persistenceStatus === "error" ? "Falha ao salvar · tente novamente" : "Salvo neste dispositivo"}</span></div>
          </div>
        </aside>
        <main className="main-surface">{children}</main>
      </div>
      {isImportOpen && <ImportDialog onClose={() => setIsImportOpen(false)} />}
      {isSearchOpen && <CommandPalette onClose={() => setIsSearchOpen(false)} navigate={onViewChange} />}
    </div>
  );
}
