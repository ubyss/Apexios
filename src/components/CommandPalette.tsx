import { useEffect, useId, useMemo, useState } from "react";
import { ArrowUpRight, FolderKanban, Search, X } from "lucide-react";
import type { AppView } from "../types";
import { useAppStore } from "../store/AppStore";
import { IconButton } from "./ui";
import { useDialogFocus } from "./useDialogFocus";

const PAGES: Array<{ label: string; view: AppView }> = [
  { label: "Visão geral", view: "dashboard" }, { label: "Coleções", view: "workspace" },
  { label: "Histórico", view: "history" }, { label: "Ambientes", view: "environments" },
  { label: "Mock servers", view: "mocks" }, { label: "Configurações", view: "settings" },
];

export function CommandPalette({ onClose, navigate }: { onClose: () => void; navigate: (view: AppView) => void }) {
  const { state, openRequest, toggleCollection } = useAppStore();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const dialog = useDialogFocus<HTMLDivElement>();
  const labelId = useId();
  const results = useMemo(() => {
    const collections = state.collections;
    const normalized = query.trim().toLocaleLowerCase();
    const matching = (text: string) => text.toLocaleLowerCase().includes(normalized);
    return [
      ...state.requests.filter((request) => collections.some((collection) => collection.id === request.collectionId) && matching(`${request.name} ${request.method} ${request.url}`)).map((request) => ({ id: request.id, label: request.name, detail: `${request.method} ${request.url || "URL não definida"}`, kind: "request" as const })),
      ...collections.filter((collection) => matching(collection.name)).map((collection) => ({ id: collection.id, label: collection.name, detail: "Coleção", kind: "collection" as const })),
      ...PAGES.filter((page) => matching(page.label)).map((page) => ({ id: page.view, label: page.label, detail: "Navegar", kind: "page" as const })),
    ].slice(0, 12);
  }, [query, state.requests, state.collections]);

  const choose = (index: number) => {
    const result = results[index];
    if (!result) return;
    if (result.kind === "request") { openRequest(result.id); navigate("workspace"); }
    if (result.kind === "collection") {
      if (!state.expandedCollectionIds.includes(result.id)) toggleCollection(result.id);
      const request = state.requests.find((item) => item.collectionId === result.id);
      if (request) openRequest(request.id);
      navigate("workspace");
    }
    if (result.kind === "page") navigate(result.id as AppView);
    onClose();
  };

  useEffect(() => {
    dialog.current?.querySelector(`[data-result-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return <div className="modal-layer command-layer" onMouseDown={onClose}>
    <div ref={dialog} className="command-dialog" role="dialog" aria-modal="true" aria-labelledby={labelId} onMouseDown={(event) => event.stopPropagation()} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "ArrowDown") { event.preventDefault(); setSelected((index) => Math.max(0, Math.min(results.length - 1, index + 1))); }
      if (event.key === "ArrowUp") { event.preventDefault(); setSelected((index) => Math.max(0, index - 1)); }
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); choose(selected); }
      if (event.key === "Tab") {
        const focusable = Array.from(dialog.current?.querySelectorAll<HTMLElement>("input, button") ?? []);
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
      <h2 id={labelId} className="sr-only">Buscar no aplicativo</h2>
      <div className="command-input"><Search size={19} /><input autoFocus aria-label="Buscar requisições, coleções ou páginas" value={query} placeholder="Buscar requisições, coleções ou páginas…" onChange={(event) => { setQuery(event.target.value); setSelected(0); }} /><IconButton icon={X} label="Fechar busca" onClick={onClose} /></div>
      <div className="command-results"><span className="command-caption">{query ? "Resultados" : "Acesso rápido"}</span>{results.length ? results.map((result, index) => <button key={`${result.kind}-${result.id}`} data-result-index={index} className={index === selected ? "is-active" : ""} onMouseEnter={() => setSelected(index)} onFocus={() => setSelected(index)} onClick={() => choose(index)}>{result.kind === "request" ? <span className="command-request-icon">↗</span> : <FolderKanban size={17} />}<span><strong>{result.label}</strong><small>{result.detail}</small></span><ArrowUpRight size={15} /></button>) : <p className="command-empty">Nenhum resultado. Tente outro nome ou endpoint.</p>}</div>
      <footer><span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span></footer>
    </div>
  </div>;
}
