import { Boxes, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauriRuntime } from "../lib/runtime";
import { useAppStore } from "../store/AppStore";
import { useEffect } from "react";

export function TitleBar() {
  const { saveNow, addToast } = useAppStore();
  const appWindow = isTauriRuntime() ? getCurrentWindow() : null;
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    let active = true;
    let closing = false;
    void getCurrentWindow().onCloseRequested(async (event) => {
      event.preventDefault();
      if (closing) return;
      closing = true;
      try { await saveNow(); await getCurrentWindow().destroy(); }
      catch { closing = false; }
    }).then((stop) => { if (active) unlisten = stop; else stop(); }).catch((error: unknown) => addToast("error", "Falha ao configurar o fechamento da janela", String(error)));
    return () => { active = false; unlisten?.(); };
  }, [saveNow, addToast]);

  if (!appWindow) return null;
  return (
    <header className="app-titlebar" data-tauri-drag-region onDoubleClick={(event) => { if (!(event.target as HTMLElement).closest("button")) void appWindow.toggleMaximize(); }}>
      <div className="titlebar-brand" data-tauri-drag-region>
        <span className="titlebar-mark"><Boxes /></span>
        <strong>Apexios</strong>
      </div>
      <div className="titlebar-controls">
        <button type="button" aria-label="Minimizar" title="Minimizar" onClick={() => void appWindow.minimize()}><Minus /></button>
        <button type="button" aria-label="Maximizar" title="Maximizar" onClick={() => void appWindow.toggleMaximize()}><Square /></button>
        <button className="titlebar-close" type="button" aria-label="Fechar" title="Fechar" onClick={() => void appWindow.close()}><X /></button>
      </div>
    </header>
  );
}
