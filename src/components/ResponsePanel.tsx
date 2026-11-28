import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Maximize2, Minimize2, Search, ZoomIn, ZoomOut } from "lucide-react";
import type { ApiResponse } from "../types";
import { useAppStore } from "../store/AppStore";
import { EmptyState, IconButton } from "./ui";
import { RadioTower } from "lucide-react";

type ResponseTab = "preview" | "json" | "raw" | "headers" | "cookies";

function prettyJson(body: string) {
  try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return body; }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function syntaxJson(value: string) {
  const escaped = escapeHtml(value);
  return escaped.replace(/("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"\s*:?)|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, (match) => {
    let cls = "json-number";
    if (/^"/.test(match)) cls = /:$/.test(match) ? "json-key" : "json-string";
    else if (/true|false/.test(match)) cls = "json-boolean";
    else if (/null/.test(match)) cls = "json-null";
    return `<span class="${cls}">${match}</span>`;
  });
}

function highlightContent(value: string, query: string, withJsonSyntax: boolean) {
  const html = withJsonSyntax ? syntaxJson(value) : escapeHtml(value);
  if (!query) return html;
  const escapedQuery = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matcher = new RegExp(escapedQuery, "gi");
  return html.split(/(<[^>]+>)/g).map((part) => part.startsWith("<") ? part : part.replace(matcher, (match) => `<mark class="response-highlight">${match}</mark>`)).join("");
}

export function ResponsePanel({ response, loading, error }: { response?: ApiResponse; loading: boolean; error: string | null }) {
  const { state, updatePreferences, addToast } = useAppStore();
  const [tab, setTab] = useState<ResponseTab>("preview");
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pretty = useMemo(() => response ? prettyJson(response.body) : "", [response]);
  const cookies = useMemo(() => response?.headers.filter((header) => header.key.toLowerCase() === "set-cookie") ?? [], [response]);
  const displayed = tab === "json" || (tab === "preview" && response?.contentType.includes("json")) ? pretty : response?.body ?? "";
  const renderedContent = useMemo(() => highlightContent(displayed, search, !!response?.contentType.includes("json") && (tab === "preview" || tab === "json" || tab === "raw")), [displayed, search, tab, response?.contentType]);

  useEffect(() => {
    if (showSearch) searchInputRef.current?.focus();
  }, [showSearch]);

  useEffect(() => {
    if (!expanded) return;
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [expanded]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(displayed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      addToast("error", "Não foi possível copiar a resposta", "Tente novamente ou baixe o conteúdo.");
    }
  };
  const download = () => {
    if (!response) return;
    const blob = new Blob([displayed], { type: response.contentType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `response-${new Date().toISOString().replace(/[:.]/g, "-")}.${response.contentType.includes("json") ? "json" : "txt"}`;
    anchor.click();
    URL.revokeObjectURL(url);
    addToast("success", "Resposta baixada");
  };

  return (
    <section className={`response-panel ${expanded ? "is-expanded" : ""}`}>
      <header className="response-header">
        <div className="response-title"><strong>Resposta</strong>{loading && <span className="sending-indicator"><i /> Enviando</span>}</div>
        {response && !loading && <div className="response-meta">
          <span className={`status-code ${response.status < 300 ? "ok" : response.status < 400 ? "redirect" : "error"}`}>{response.status} {response.statusText}</span>
          <span>{response.time} ms</span><span>{formatBytes(response.size)}</span>
        </div>}
        <div className="response-tools">
          <IconButton icon={ZoomOut} label="Diminuir zoom" disabled={state.preferences.responseZoom <= 10} onClick={() => updatePreferences({ responseZoom: Math.max(10, state.preferences.responseZoom - 1) })} />
          <span className="zoom-value">{state.preferences.responseZoom}px</span>
          <IconButton icon={ZoomIn} label="Aumentar zoom" disabled={state.preferences.responseZoom >= 20} onClick={() => updatePreferences({ responseZoom: Math.min(20, state.preferences.responseZoom + 1) })} />
        </div>
      </header>
      <div className="response-tabs">
        {(["preview", "json", "raw", "headers", "cookies"] as ResponseTab[]).map((item) => <button key={item} className={tab === item ? "is-active" : ""} onClick={() => setTab(item)}>{({ preview: "Preview", json: "JSON", raw: "Raw", headers: `Headers${response ? ` (${response.headers.length})` : ""}`, cookies: "Cookies" } as Record<ResponseTab, string>)[item]}</button>)}
      </div>
      <div className="response-content">
        {response && !loading && !error && <div className="response-content-actions">
          <IconButton icon={Search} label="Buscar" aria-expanded={showSearch} onClick={() => { setShowSearch(!showSearch); if (showSearch) setSearch(""); }} />
          <div className={`response-inline-search ${showSearch ? "is-open" : ""}`}>
            <input ref={searchInputRef} aria-label="Buscar na resposta" tabIndex={showSearch ? 0 : -1} value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setShowSearch(false); setSearch(""); } }} placeholder="Buscar na resposta" />
            <span>{search && displayed ? displayed.toLowerCase().split(search.toLowerCase()).length - 1 : 0}</span>
          </div>
          <IconButton icon={copied ? Check : Copy} label="Copiar resposta" onClick={copy} disabled={!response} />
          <IconButton icon={Download} label="Baixar resposta" onClick={download} disabled={!response} />
          <IconButton icon={expanded ? Minimize2 : Maximize2} label={expanded ? "Fechar tela expandida" : "Expandir resposta"} onClick={() => setExpanded(!expanded)} />
        </div>}
        {loading ? <div className="response-loading"><i /><i /><i /><i /><i /><span>Aguardando resposta do servidor…</span></div>
          : error ? <div className="response-error"><span>Falha na requisição</span><strong>{error}</strong><p>Verifique a URL, a conexão e as configurações de autenticação.</p></div>
          : !response ? <EmptyState icon={RadioTower} title="Envie uma requisição" description="O status, o tempo e o conteúdo da resposta aparecerão aqui." />
          : tab === "headers" ? <div className="response-table">{response.headers.map((header) => <div key={header.id}><strong>{header.key}</strong><span>{header.value}</span></div>)}</div>
          : tab === "cookies" ? cookies.length ? <div className="response-table">{cookies.map((cookie) => <div key={cookie.id}><strong>{cookie.value.split("=")[0]}</strong><span>{cookie.value}</span></div>)}</div> : <EmptyState icon={RadioTower} title="Nenhum cookie disponível" description="Cookies retornados pelo servidor aparecerão aqui." />
          : tab === "preview" && response.contentType.includes("text/html") ? <iframe className="html-preview" sandbox="" srcDoc={response.body} title="Preview da resposta HTML" />
          : <pre className="wrap" style={{ fontSize: state.preferences.responseZoom }} dangerouslySetInnerHTML={{ __html: renderedContent }} />}
      </div>
    </section>
  );
}
