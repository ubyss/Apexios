import { Boxes, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";

const appWindow = getCurrentWindow();

export function TitleBar() {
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
