import { Database, History, Moon, RotateCcw, Save, ShieldCheck, Sun, Type } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  getPalettesForScheme,
  getSchemeForMode,
  getThemeMode,
  themeForModeChange,
} from "../lib/themes";
import { useAppStore } from "../store/AppStore";
import type { ThemePreference } from "../types";
import { ConfirmDialog } from "./AppDialog";
import { Button, PageHeader, Panel, Segmented, Select, Toggle } from "./ui";

const FONT_OPTIONS = [
  { value: "geist-mono", label: "Geist Mono" },
  { value: "inter", label: "Inter" },
  { value: "poppins", label: "Poppins" },
  { value: "roboto", label: "Roboto" },
  { value: "source-sans", label: "Source Sans 3" },
] as const;

const FONT_SIZE_OPTIONS = [
  { value: "14", label: "14 px — Pequena" },
  { value: "16", label: "16 px — Padrão" },
  { value: "18", label: "18 px — Grande" },
] as const;

const MODE_ITEMS = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
  { value: "system", label: "Sistema" },
] as const;

function subscribePrefersDark(onChange: () => void): () => void {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function SettingsView() {
  const store = useAppStore();
  const { preferences } = store.state;
  const [isResetOpen, setIsResetOpen] = useState(false);
  const prefersDark = useSyncExternalStore(subscribePrefersDark, getPrefersDark, () => false);
  const modeValue = getThemeMode(preferences.theme);
  const paletteScheme = getSchemeForMode(modeValue, prefersDark);
  const visiblePalettes = useMemo(() => getPalettesForScheme(paletteScheme), [paletteScheme]);

  return (
    <div className="page settings-page">
      <PageHeader eyebrow="Apexios" title="Configurações" description="Preferências locais deste dispositivo." actions={<Button icon={Save} onClick={() => store.addToast("success", "Preferências salvas")}>Salvar alterações</Button>} />
      <div className="settings-grid">
        <Panel className="settings-card appearance-settings-card">
          <header>
            <span><Sun /><Moon /></span>
            <div>
              <strong>Aparência</strong>
              <p>6 paletas claras e 6 escuras, filtradas pelo modo.</p>
            </div>
          </header>
          <div className="appearanceLayout">
            <div className="appearanceLayout__mode">
              <span className="appearanceLayout__label">Modo</span>
              <Segmented
                items={[...MODE_ITEMS]}
                value={modeValue}
                onChange={(mode) => {
                  store.updatePreferences({
                    theme: themeForModeChange(preferences.theme, mode, prefersDark),
                  });
                }}
              />
            </div>
            <div className="appearanceLayout__themes">
              <span className="appearanceLayout__label">
                Paleta {paletteScheme === "dark" ? "escura" : "clara"}
              </span>
              <div className="themePicker" role="listbox" aria-label={`Paletas ${paletteScheme === "dark" ? "escuras" : "claras"}`}>
                {visiblePalettes.map((theme) => {
                  const isActive =
                    preferences.theme === theme.id ||
                    (preferences.theme === "system" && theme.id === (prefersDark ? "dark" : "light"));
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      role="option"
                      className={`themePicker__option ${isActive ? "themePicker__option--active" : ""}`}
                      aria-selected={isActive}
                      onClick={() => store.updatePreferences({ theme: theme.id as ThemePreference })}
                    >
                      <span className="themePicker__swatches" aria-hidden>
                        {theme.swatches.map((color) => (
                          <i key={`${theme.id}-${color}`} style={{ background: color }} />
                        ))}
                      </span>
                      <strong>{theme.label}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Panel>
        <Panel className="settings-card typography-settings-card"><header><span><Type /></span><div><strong>Tipografia</strong><p>Personalize a fonte e o tamanho dos textos do aplicativo.</p></div></header><div className="setting-row"><span><strong>Família da fonte</strong><p>Cinco opções gratuitas para toda a interface.</p></span><Select value={preferences.fontFamily} ariaLabel="Família da fonte" options={FONT_OPTIONS} onChange={(fontFamily) => store.updatePreferences({ fontFamily })} /></div><div className="setting-row"><span><strong>Tamanho da fonte</strong><p>Ajusta proporcionalmente textos auxiliares e títulos.</p></span><Select value={preferences.fontSize} ariaLabel="Tamanho da fonte" options={FONT_SIZE_OPTIONS} onChange={(fontSize) => store.updatePreferences({ fontSize })} /></div></Panel>
        <Panel className="settings-card security-settings-card"><header><span><ShieldCheck /></span><div><strong>Segurança</strong><p>Proteções para ações destrutivas.</p></div></header><div className="setting-row"><span><strong>Confirmar antes de excluir</strong><p>Solicita confirmação para dados permanentes.</p></span><Toggle checked={preferences.confirmDelete} onChange={(confirmDelete) => store.updatePreferences({ confirmDelete })} label="Confirmar antes de excluir" /></div></Panel>
        <Panel className="settings-card history-settings-card"><header><span><History /></span><div><strong>Histórico</strong><p>Controle os registros de execução.</p></div></header><div className="setting-row"><span><strong>Salvar histórico</strong><p>Mantém até 500 execuções neste dispositivo.</p></span><Toggle checked={preferences.saveHistory} onChange={(saveHistory) => store.updatePreferences({ saveHistory })} label="Salvar histórico" /></div></Panel>
        <Panel className="settings-card storage-settings-card"><header><span><Database /></span><div><strong>Armazenamento local</strong><p>Workspaces, coleções e preferências persistentes.</p></div></header><div className="storage-meter"><div><span style={{ width: `${Math.min(100, JSON.stringify(store.state).length / 5000)}%` }} /></div><small>{(new Blob([JSON.stringify(store.state)]).size / 1024).toFixed(1)} KB em uso</small></div><Button tone="danger" icon={RotateCcw} onClick={() => setIsResetOpen(true)}>Redefinir dados locais</Button></Panel>
      </div>
      {isResetOpen && (
        <ConfirmDialog
          eyebrow="Armazenamento"
          title="Redefinir dados"
          message="Apagar todos os dados locais do Apexios? Workspaces, coleções, ambientes e histórico serão removidos."
          confirmLabel="Apagar tudo"
          danger
          onClose={() => setIsResetOpen(false)}
          onConfirm={() => store.resetLocalData()}
        />
      )}
    </div>
  );
}
