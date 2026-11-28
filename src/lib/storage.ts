import { invoke } from "@tauri-apps/api/core";
import { initialState } from "./defaults";
import { getThemeMode, isKnownTheme } from "./themes";
import { isTauriRuntime } from "./runtime";
import type { PersistedState } from "../types";

const STORAGE_KEY = "apexios:state:v1";
const LEGACY_STORAGE_KEY = "appxios:state:v1";
let saveQueue: Promise<void> = Promise.resolve();

function normalizeState(saved: Partial<PersistedState>): PersistedState {
  if (saved.version !== undefined && saved.version !== 1) throw new Error("Versão de dados locais não suportada.");
  for (const key of ["workspaces", "collections", "folders", "requests", "environments", "mockServers", "history", "openTabs", "expandedCollectionIds", "expandedFolderIds"] as const) {
    if (saved[key] !== undefined && !Array.isArray(saved[key])) throw new Error(`Dados locais inválidos: ${key}.`);
  }
  const preferences = { ...initialState.preferences, ...saved.preferences };
  if (!isKnownTheme(preferences.theme)) preferences.theme = initialState.preferences.theme;
  for (const scheme of ["light", "dark"] as const) {
    const key = scheme === "dark" ? "darkPalette" : "lightPalette";
    const palette = preferences[key];
    if (palette && (!isKnownTheme(palette) || getThemeMode(palette) !== scheme)) delete preferences[key];
    if (preferences.theme !== "system" && getThemeMode(preferences.theme) === scheme) preferences[key] = preferences.theme;
  }
  if (!["inter", "geist-mono", "poppins", "roboto", "source-sans"].includes(preferences.fontFamily)) preferences.fontFamily = "inter";
  if (!["14", "16", "18"].includes(preferences.fontSize)) preferences.fontSize = "16";
  return { ...initialState, ...saved, preferences, version: 1 };
}

export async function loadAppState(): Promise<PersistedState> {
  if (isTauriRuntime()) {
    const native = await invoke<PersistedState | null>("load_app_state");
    if (native) return normalizeState(native);
  }
  const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return initialState;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Dados locais inválidos.");
  const state = normalizeState(parsed as Partial<PersistedState>);
  // Remove the old WebView data only after the native file has been written successfully.
  if (isTauriRuntime()) {
    await saveAppState(state);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  }
  return state;
}

export function saveAppState(state: PersistedState): Promise<void> {
  const snapshot = JSON.stringify(state);
  const operation = saveQueue.catch(() => undefined).then(async () => {
    if (isTauriRuntime()) {
      await invoke("save_app_state", { state: JSON.parse(snapshot) });
    } else {
      localStorage.setItem(STORAGE_KEY, snapshot);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  });
  saveQueue = operation;
  return operation;
}

export function resetAppState(state: PersistedState): Promise<void> {
  const snapshot = JSON.stringify(state);
  const operation = saveQueue.catch(() => undefined).then(async () => {
    if (isTauriRuntime()) await invoke("reset_app_state", { state: JSON.parse(snapshot) });
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    if (!isTauriRuntime()) localStorage.setItem(STORAGE_KEY, snapshot);
  });
  saveQueue = operation;
  return operation;
}
