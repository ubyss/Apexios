import { useState, type ReactNode } from "react";
import {
  Boxes,
  Clock3,
  FlaskConical,
  FolderKanban,
  House,
  Import,
  Search,
  ServerCog,
  Settings,
  Moon,
  Sun,
} from "lucide-react";
import type { AppView } from "../types";
import { isDarkScheme, themeForModeChange } from "../lib/themes";
import { useAppStore } from "../store/AppStore";
import { Toasts } from "./ui";
import { ImportDialog } from "./ImportDialog";

const NAV: Array<{ view: AppView; label: string; icon: typeof House }> = [
  { view: "dashboard", label: "Início", icon: House },
  { view: "workspace", label: "Workspaces", icon: FolderKanban },
  { view: "history", label: "Histórico", icon: Clock3 },
  { view: "environments", label: "Ambientes", icon: FlaskConical },
  { view: "mocks", label: "Mock servers", icon: ServerCog },
];

export function AppShell({ view, onViewChange, context, children }: { view: AppView; onViewChange: (view: AppView) => void; context: ReactNode; children: ReactNode }) {
  const { state, updatePreferences, toasts, dismissToast } = useAppStore();
  const [isImportOpen, setIsImportOpen] = useState(false);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDarkTheme = isDarkScheme(state.preferences.theme, prefersDark);

  return (
    <div className="desktop-canvas">
      <div className={`app-frame ${view !== "workspace" ? "is-compact-shell" : ""}`}>
        <aside className="icon-rail">
          <nav aria-label="Navegação principal">
            {NAV.map(({ view: itemView, label, icon: Icon }) => (
              <button key={itemView} className={view === itemView ? "is-active" : ""} onClick={() => onViewChange(itemView)} aria-label={label} title={label}>
                <Icon size={20} strokeWidth={1.65} />
              </button>
            ))}
          </nav>
          <div className="rail-bottom">
            <button
              className="theme-toggle-button"
              onClick={() => updatePreferences({
                theme: themeForModeChange(state.preferences.theme, isDarkTheme ? "light" : "dark", prefersDark),
              })}
              aria-label={isDarkTheme ? "Ativar tema claro" : "Ativar tema escuro"}
              title={isDarkTheme ? "Tema claro" : "Tema escuro"}
            >
              {isDarkTheme ? <Sun size={20} strokeWidth={1.8} /> : <Moon size={20} strokeWidth={1.8} />}
            </button>
            <button className={view === "settings" ? "is-active" : ""} onClick={() => onViewChange("settings")} aria-label="Configurações" title="Configurações"><Settings size={20} /></button>
          </div>
        </aside>
        {view === "workspace" && <aside className="context-sidebar">
          <div className="sidebar-brand">
            <div><span className="brand-symbol"><Boxes size={17} /></span><strong>Apexios</strong></div>
          </div>
          <div className="sidebar-search"><Search size={13} /><input placeholder="Buscar no Apexios" /><kbd>⌘ K</kbd></div>
          <div className="context-content">{context}</div>
          <div className="sidebar-footer">
            <button type="button" className="sidebar-footer__import" onClick={() => setIsImportOpen(true)}><Import size={14} /> Importar</button>
          </div>
        </aside>}
        <main className="main-surface">{children}</main>
      </div>
      <Toasts items={toasts} onDismiss={dismissToast} />
      {isImportOpen && <ImportDialog onClose={() => setIsImportOpen(false)} />}
    </div>
  );
}
