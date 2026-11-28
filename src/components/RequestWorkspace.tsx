import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Code2, FolderOpen, Pencil, Plus, Save, Send, Settings2, X } from "lucide-react";
import type { ApiRequest, AuthType, BodyType, HistoryEntry, HttpMethod } from "../types";
import { createId } from "../lib/id";
import { executeRequest } from "../lib/http";
import { resolveVariables, rowsToVariables } from "../lib/variables";
import { useAppStore } from "../store/AppStore";
import { Button, EmptyState, IconButton, Segmented, Select, Toggle } from "./ui";
import { KeyValueEditor } from "./KeyValueEditor";
import { ResponsePanel } from "./ResponsePanel";

type RequestTab = "params" | "authorization" | "headers" | "body" | "scripts" | "settings";
const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const BODY_TYPES: Array<{ value: BodyType; label: string }> = [
  { value: "none", label: "None" }, { value: "json", label: "JSON" }, { value: "text", label: "Text" },
  { value: "form-data", label: "Form Data" }, { value: "urlencoded", label: "URL Encoded" }, { value: "binary", label: "Binary" }, { value: "graphql", label: "GraphQL" },
];

export function RequestWorkspace() {
  const store = useAppStore();
  const { state, responses } = store;
  const request = state.requests.find((item) => item.id === state.activeRequestId);
  const tabs = state.openTabs.map((id) => state.requests.find((item) => item.id === id)).filter(Boolean) as ApiRequest[];
  const [editorTab, setEditorTab] = useState<RequestTab>("params");
  const [pendingRequests, setPendingRequests] = useState<string[]>([]);
  const [requestErrors, setRequestErrors] = useState<Record<string, string | null>>({});
  const loading = !!request && pendingRequests.includes(request.id);
  const error = request ? requestErrors[request.id] ?? null : null;
  const [dirty, setDirty] = useState(false);
  const [responseHeight, setResponseHeight] = useState(43);
  const saveTimer = useRef<number | undefined>(undefined);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const save = () => {
    void store.saveNow().then(() => { setDirty(false); store.addToast("success", "Requisição salva"); }).catch(() => undefined);
  };

  const activeEnvironment = state.environments.find((item) => item.id === state.activeEnvironmentId);
  const collection = request ? state.collections.find((item) => item.id === request.collectionId) : undefined;
  const variables = useMemo(() => rowsToVariables(collection?.variables ?? [], activeEnvironment?.variables ?? []), [collection, activeEnvironment]);
  const urlResolution = request ? resolveVariables(request.url, variables) : { resolved: "", missing: [] };

  const newRequest = () => {
    const collectionId = collection?.id ?? state.collections[0]?.id ?? store.createCollection("Minha primeira coleção");
    if (collectionId) store.createRequest(collectionId);
  };

  const patch = (updates: Partial<ApiRequest>) => {
    if (!request) return;
    setDirty(true);
    store.updateRequest(request.id, updates);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => setDirty(false), 320);
  };

  const send = async () => {
    if (!request || loading) return;
    if (!request.url.trim()) { store.addToast("info", "Informe a URL da requisição"); return; }
    setPendingRequests((current) => [...current, request.id]);
    setRequestErrors((current) => ({ ...current, [request.id]: null }));
    try {
      const effectiveRequest = request.auth.type === "inherit" && collection ? { ...request, auth: collection.auth } : request;
      const response = await executeRequest(effectiveRequest, variables);
      store.setResponse(request.id, response);
      const entry: HistoryEntry = { ...response, id: createId("history"), method: request.method, url: urlResolution.resolved, requestName: request.name, environmentId: state.activeEnvironmentId };
      store.addHistory(entry);
      store.addToast("success", `${response.status} ${response.statusText || "Resposta recebida"}`, `${response.time} ms · ${response.size} bytes`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Erro desconhecido";
      setRequestErrors((current) => ({ ...current, [request.id]: message }));
      const now = Date.now();
      store.addHistory({ id: createId("history"), requestId: request.id, requestName: request.name, method: request.method, url: urlResolution.resolved, environmentId: state.activeEnvironmentId, status: 0, statusText: "Falha", time: 0, size: 0, headers: [], body: "", contentType: "text/plain", receivedAt: now, error: message });
      store.addToast("error", "Falha na requisição", message);
    } finally { setPendingRequests((current) => current.filter((id) => id !== request.id)); }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); void send(); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); save(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const beginResize = (event: React.PointerEvent) => {
    event.preventDefault();
    const container = (event.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const onMove = (move: PointerEvent) => setResponseHeight(Math.min(72, Math.max(24, ((container.bottom - move.clientY) / container.height) * 100)));
    const stop = () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", stop); };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  };

  return (
    <div className="request-workspace">
      <div className="request-tabs-bar">
        <div className="request-tabs-scroll">
          {tabs.map((tab) => <button key={tab.id} className={`request-tab ${tab.id === request?.id ? "is-active" : ""}`} onClick={() => store.openRequest(tab.id)}>
            <span className={`method-dot method-${tab.method.toLowerCase()}`} />
            <span>{tab.name}</span>
            {tab.id === request?.id && dirty && <i className="dirty-dot" />}
            <X className="request-tab-close" size={17} strokeWidth={1.8} onClick={(event) => { event.stopPropagation(); store.closeTab(tab.id); }} />
          </button>)}
          <button className="request-new-tab" type="button" aria-label="Nova requisição" title="Nova requisição" onClick={newRequest}>
            <Plus size={18} strokeWidth={1.8} />
          </button>
        </div>
        <div className="tab-actions"><span>{store.persistenceStatus === "error" ? "Falha ao salvar" : dirty || store.persistenceStatus === "saving" ? "Salvando…" : request ? "Salvo localmente" : ""}</span></div>
      </div>
      {!request ? (
        <EmptyState icon={Send} title="Abra ou crie uma requisição" description="Selecione uma requisição na coleção para começar a editar e enviar." action={<Button tone="primary" icon={Plus} onClick={newRequest}>Nova requisição</Button>} />
      ) : (
        <div className="request-split" style={{ "--response-height": `${responseHeight}%` } as React.CSSProperties}>
          <section className="request-editor">
            <header className="request-titlebar">
              <div className="request-path"><span className="request-path-collection">{collection?.icon ? <img className="request-path-collection__icon" src={collection.icon} alt="" /> : <FolderOpen size={15} strokeWidth={1.7} />}{collection?.name ?? "Coleção"}</span><span className="request-path-separator" aria-hidden="true">/</span><input ref={titleInputRef} aria-label="Nome da requisição" value={request.name} style={{ width: `${Math.min(32, Math.max(4, request.name.length + 1))}ch` }} onChange={(event) => patch({ name: event.target.value })} /><IconButton className="request-title-edit" icon={Pencil} label="Editar nome da requisição" size="sm" onClick={() => { titleInputRef.current?.focus(); titleInputRef.current?.select(); }} /></div>
              <Button icon={Save} onClick={save}>Salvar</Button>
            </header>
            <div className="request-urlbar">
              <Select value={request.method} ariaLabel="Método HTTP" className={`method-picker method-${request.method.toLowerCase()}`} options={METHODS.map((method) => ({ value: method, label: method, className: `method-${method.toLowerCase()}` }))} onChange={(method) => patch({ method })} />
              <div className={`url-input ${urlResolution.missing.length ? "has-error" : ""}`}>
                <input aria-label="URL da requisição" value={request.url} placeholder="https://api.exemplo.com/v1/recurso" spellCheck={false} onChange={(event) => patch({ url: event.target.value })} />
                {urlResolution.missing.length > 0 && <span title={`Variáveis não encontradas: ${urlResolution.missing.join(", ")}`}><AlertTriangle size={14} /></span>}
              </div>
              <Button tone="primary" className="send-button" onClick={() => void send()} disabled={loading}><Send size={14} />{loading ? "Enviando" : "Enviar"}</Button>
            </div>
            {urlResolution.missing.length > 0 && <div className="variable-warning"><AlertTriangle size={13} /> Variáveis não definidas: {urlResolution.missing.map((name) => <code key={name}>{`{{${name}}}`}</code>)}</div>}
            <nav className="editor-tabs">
              {(["params", "authorization", "headers", "body", "scripts", "settings"] as RequestTab[]).map((tab) => <button className={editorTab === tab ? "is-active" : ""} key={tab} onClick={() => setEditorTab(tab)}>{({ params: "Params", authorization: "Authorization", headers: "Headers", body: "Body", scripts: "Scripts", settings: "Settings" } as Record<RequestTab, string>)[tab]}{tab === "headers" && request.headers.filter((row) => row.enabled && row.key).length > 0 && <span>{request.headers.filter((row) => row.enabled && row.key).length}</span>}</button>)}
            </nav>
            <div className="editor-content">
              {editorTab === "params" && <EditorSection title="Query parameters" description="Parâmetros ativos são adicionados automaticamente à URL."><KeyValueEditor rows={request.params} onChange={(params) => patch({ params })} /></EditorSection>}
              {editorTab === "headers" && <EditorSection title="Request headers" description="Cabeçalhos enviados junto com a requisição."><KeyValueEditor rows={request.headers} onChange={(headers) => patch({ headers })} /></EditorSection>}
              {editorTab === "authorization" && <AuthorizationEditor request={request} onChange={patch} />}
              {editorTab === "body" && <BodyEditor request={request} onChange={patch} />}
              {editorTab === "scripts" && <ScriptsEditor request={request} onChange={patch} />}
              {editorTab === "settings" && <SettingsEditor request={request} onChange={patch} />}
            </div>
          </section>
          <div className="resize-handle horizontal" onPointerDown={beginResize}><span /></div>
          <ResponsePanel key={request.id} response={responses[request.id]} loading={loading} error={error} />
        </div>
      )}
    </div>
  );
}

function EditorSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <section className="editor-section"><header><div><strong>{title}</strong>{description && <p>{description}</p>}</div></header>{children}</section>;
}

function AuthorizationEditor({ request, onChange }: { request: ApiRequest; onChange: (patch: Partial<ApiRequest>) => void }) {
  const type = request.auth.type;
  const setAuth = (patch: Partial<ApiRequest["auth"]>) => onChange({ auth: { ...request.auth, ...patch } });
  return <EditorSection title="Authorization" description="A autenticação pode usar variáveis do ambiente ativo.">
    <div className="auth-layout">
      <div className="auth-types">{(["inherit", "none", "bearer", "basic", "api-key", "oauth2"] as AuthType[]).map((item) => <button className={type === item ? "is-active" : ""} key={item} onClick={() => setAuth({ type: item })}>{({ inherit: "Herdar da coleção", none: "No Auth", bearer: "Bearer Token", basic: "Basic Auth", "api-key": "API Key", oauth2: "OAuth 2.0" } as Record<AuthType, string>)[item]}{item === "oauth2" && <small>Em breve</small>}</button>)}</div>
      <div className="auth-form">
        {type === "inherit" && <div className="inline-empty"><Code2 size={20} /><strong>Autenticação herdada</strong><p>Usa a configuração definida na coleção.</p></div>}
        {type === "none" && <div className="inline-empty"><Code2 size={20} /><strong>Sem autenticação</strong><p>A requisição será enviada sem credenciais.</p></div>}
        {type === "bearer" && <FormField label="Token"><input value={request.auth.token ?? ""} onChange={(event) => setAuth({ token: event.target.value })} placeholder="{{accessToken}}" /></FormField>}
        {type === "basic" && <><FormField label="Usuário"><input value={request.auth.username ?? ""} onChange={(event) => setAuth({ username: event.target.value })} /></FormField><FormField label="Senha"><input type="password" value={request.auth.password ?? ""} onChange={(event) => setAuth({ password: event.target.value })} /></FormField></>}
        {type === "api-key" && <><FormField label="Chave"><input value={request.auth.key ?? ""} onChange={(event) => setAuth({ key: event.target.value })} placeholder="X-API-Key" /></FormField><FormField label="Valor"><input value={request.auth.value ?? ""} onChange={(event) => setAuth({ value: event.target.value })} placeholder="{{apiKey}}" /></FormField><FormField label="Adicionar em"><Select value={request.auth.addTo ?? "header"} ariaLabel="Destino da API Key" options={[{ value: "header", label: "Header" }, { value: "query", label: "Query parameter" }]} onChange={(addTo) => setAuth({ addTo })} /></FormField></>}
        {type === "oauth2" && <div className="inline-empty"><Settings2 size={20} /><strong>Arquitetura preparada</strong><p>O fluxo OAuth 2.0 será disponibilizado em uma próxima versão.</p></div>}
      </div>
    </div>
  </EditorSection>;
}

function BodyEditor({ request, onChange }: { request: ApiRequest; onChange: (patch: Partial<ApiRequest>) => void }) {
  const updateBody = (patch: Partial<ApiRequest["body"]>) => onChange({ body: { ...request.body, ...patch } });
  return <EditorSection title="Request body">
    <Segmented items={BODY_TYPES} value={request.body.type} onChange={(type) => updateBody({ type })} className="body-segments" />
    {request.body.type === "none" ? <div className="inline-empty"><Code2 size={20} /><strong>Esta requisição não possui body</strong><p>Escolha um formato acima para adicionar conteúdo.</p></div>
      : ["form-data", "urlencoded"].includes(request.body.type) ? <KeyValueEditor rows={request.body.rows} onChange={(rows) => updateBody({ rows })} />
      : <div className="code-editor"><div className="code-gutter">{request.body.content.split("\n").map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea value={request.body.content} onChange={(event) => updateBody({ content: event.target.value })} spellCheck={false} placeholder={request.body.type === "json" ? "{\n  \"name\": \"Apexios\"\n}" : request.body.type === "graphql" ? "query {\n  users { id name }\n}" : "Conteúdo da requisição"} /></div>}
  </EditorSection>;
}

function ScriptsEditor({ request, onChange }: { request: ApiRequest; onChange: (patch: Partial<ApiRequest>) => void }) {
  const [script, setScript] = useState<"pre" | "test">("pre");
  const value = script === "pre" ? request.preRequestScript : request.testScript;
  return <EditorSection title="Scripts" description="JavaScript executado no ciclo da requisição.">
    <Segmented items={[{ value: "pre", label: "Pre-request" }, { value: "test", label: "Tests" }]} value={script} onChange={setScript} />
    <div className="code-editor script-editor"><div className="code-gutter">{value.split("\n").map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea value={value} onChange={(event) => onChange(script === "pre" ? { preRequestScript: event.target.value } : { testScript: event.target.value })} spellCheck={false} placeholder={script === "pre" ? "// Defina variáveis antes do envio" : "// Valide a resposta recebida"} /></div>
  </EditorSection>;
}

function SettingsEditor({ request, onChange }: { request: ApiRequest; onChange: (patch: Partial<ApiRequest>) => void }) {
  return <EditorSection title="Request settings"><div className="settings-list"><div><span><strong>Seguir redirecionamentos</strong><p>Segue automaticamente respostas HTTP 3xx.</p></span><Toggle checked={request.followRedirects} onChange={(followRedirects) => onChange({ followRedirects })} label="Seguir redirecionamentos" /></div><div><span><strong>Timeout</strong><p>Tempo máximo para aguardar uma resposta.</p></span><label className="timeout-input"><input type="number" min={100} step={100} value={request.timeout} onChange={(event) => onChange({ timeout: Number(event.target.value) })} /><span>ms</span></label></div></div></EditorSection>;
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) { return <label className="form-field"><span>{label}</span>{children}</label>; }
