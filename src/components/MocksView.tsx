import { useEffect, useState } from "react";
import { Copy, Plus, Power, ServerCog, Square, Trash2 } from "lucide-react";
import type { HttpMethod, MockRoute } from "../types";
import { isMockServerAvailable, startMockServer, stopMockServer, syncMockRoutes } from "../lib/mockServer";
import { useAppStore } from "../store/AppStore";
import { ConfirmDialog, PromptDialog } from "./AppDialog";
import { KeyValueEditor } from "./KeyValueEditor";
import { Button, EmptyState, IconButton, Input, PageHeader, Panel, Select, Toggle } from "./ui";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

export function MocksView() {
  const store = useAppStore();
  const { state } = store;
  const servers = state.mockServers.filter((item) => item.workspaceId === state.activeWorkspaceId);
  const active = servers.find((item) => item.id === state.activeMockServerId) ?? servers[0];
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [runningServerId, setRunningServerId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const tauriAvailable = isMockServerAvailable();
  const isRunning = !!active && runningServerId === active.id;
  const baseUrl = active ? `http://127.0.0.1:${active.port}` : "";

  useEffect(() => {
    if (!active || runningServerId !== active.id) return;
    void syncMockRoutes(active.routes).catch(() => undefined);
  }, [active, runningServerId]);

  useEffect(() => () => {
    void stopMockServer().catch(() => undefined);
  }, []);

  const openCreate = () => setIsCreateOpen(true);

  const requestDelete = () => {
    if (!active) return;
    if (!state.preferences.confirmDelete) {
      void handleDelete(active.id);
      return;
    }
    setIsDeleteOpen(true);
  };

  const handleDelete = async (serverId: string) => {
    if (runningServerId === serverId) {
      try {
        await stopMockServer();
      } catch {
        /* ignore */
      }
      setRunningServerId(null);
    }
    store.deleteMockServer(serverId);
  };

  const toggleServer = async () => {
    if (!active) return;
    if (!tauriAvailable) {
      store.addToast("info", "Disponível no desktop", "Inicie com npm run dev:tauri para ligar o servidor mock.");
      return;
    }
    setIsBusy(true);
    try {
      if (isRunning) {
        await stopMockServer();
        setRunningServerId(null);
        store.addToast("success", "Mock server parado");
      } else {
        if (runningServerId) await stopMockServer();
        const url = await startMockServer(active.port, active.routes);
        setRunningServerId(active.id);
        store.addToast("success", "Mock server ligado", url);
      }
    } catch (error) {
      store.addToast("error", "Falha no mock server", error instanceof Error ? error.message : "Erro desconhecido");
    } finally {
      setIsBusy(false);
    }
  };

  const copyBaseUrl = async () => {
    if (!baseUrl) return;
    try {
      await navigator.clipboard.writeText(baseUrl);
      store.addToast("success", "URL copiada", baseUrl);
    } catch {
      store.addToast("error", "Não foi possível copiar a URL");
    }
  };

  const patchRoute = (routeId: string, patch: Partial<MockRoute>) => {
    if (!active) return;
    store.updateMockRoute(active.id, routeId, patch);
  };

  return (
    <div className="page mocks-page">
      <PageHeader
        eyebrow="Ferramentas"
        title="Mock servers"
        description="Prepare contratos antes do backend estar disponível."
        actions={<Button tone="primary" icon={Plus} onClick={openCreate}>Novo mock server</Button>}
      />
      {!servers.length ? (
        <Panel>
          <EmptyState
            icon={ServerCog}
            title="Nenhum mock server"
            description="Crie rotas com método, path, status e body, depois ligue um servidor local pelo Tauri."
            action={<Button tone="primary" icon={Plus} onClick={openCreate}>Criar mock server</Button>}
          />
        </Panel>
      ) : (
        <div className="mockServerLayout">
          <Panel className="mockServerList">
            <header className="mockServerList__header">
              <strong>Servers</strong>
              <span>{servers.length}</span>
            </header>
            {servers.map((server) => (
              <button
                key={server.id}
                type="button"
                className={`mockServerList__item ${active?.id === server.id ? "mockServerList__item--active" : ""}`}
                onClick={() => store.setActiveMockServer(server.id)}
              >
                <span className={`mockServerList__status ${runningServerId === server.id ? "mockServerList__status--running" : ""}`} />
                <div className="mockServerList__meta">
                  <strong>{server.name}</strong>
                  <p>:{server.port} · {server.routes.filter((route) => route.enabled).length} rotas</p>
                </div>
              </button>
            ))}
          </Panel>
          {active && (
            <Panel className="mockServerEditor">
              <header className="mockServerEditor__header">
                <div className="mockServerEditor__identity">
                  <Input
                    value={active.name}
                    onChange={(event) => store.updateMockServer(active.id, { name: event.target.value })}
                    aria-label="Nome do mock server"
                  />
                  <div className="mockServerEditor__portRow">
                    <label htmlFor="mock-server-port">Porta</label>
                    <Input
                      id="mock-server-port"
                      type="number"
                      min={1}
                      max={65535}
                      value={String(active.port)}
                      onChange={(event) => {
                        const port = Number(event.target.value);
                        if (Number.isFinite(port)) store.updateMockServer(active.id, { port });
                      }}
                    />
                    <code className="mockServerEditor__url">{baseUrl}</code>
                    <IconButton icon={Copy} label="Copiar URL" onClick={() => void copyBaseUrl()} />
                  </div>
                </div>
                <div className="mockServerEditor__actions">
                  <Button
                    tone={isRunning ? "danger" : "primary"}
                    icon={isRunning ? Square : Power}
                    disabled={isBusy}
                    onClick={() => void toggleServer()}
                  >
                    {isRunning ? "Parar" : "Iniciar"}
                  </Button>
                  <IconButton icon={Trash2} label="Excluir mock server" onClick={requestDelete} />
                </div>
              </header>
              {!tauriAvailable && (
                <div className="mockServerEditor__notice">
                  Start/stop exige o app desktop. Use <code>npm run dev:tauri</code>.
                </div>
              )}
              <div className="mockServerRoutes">
                <div className="mockServerRoutes__toolbar">
                  <strong>Rotas</strong>
                  <Button icon={Plus} onClick={() => store.addMockRoute(active.id)}>Adicionar rota</Button>
                </div>
                {active.routes.map((route) => (
                  <article key={route.id} className={`mockServerRoute ${route.enabled ? "" : "mockServerRoute--disabled"}`}>
                    <div className="mockServerRoute__row">
                      <Select
                        value={route.method}
                        ariaLabel="Método HTTP"
                        className={`method-picker method-${route.method.toLowerCase()}`}
                        options={METHODS.map((method) => ({ value: method, label: method, className: `method-${method.toLowerCase()}` }))}
                        onChange={(method) => patchRoute(route.id, { method })}
                      />
                      <Input
                        value={route.path}
                        placeholder="/users/:id"
                        aria-label="Path da rota"
                        onChange={(event) => patchRoute(route.id, { path: event.target.value })}
                      />
                      <Input
                        type="number"
                        min={100}
                        max={599}
                        value={String(route.status)}
                        aria-label="Status HTTP"
                        className="mockServerRoute__status"
                        onChange={(event) => {
                          const status = Number(event.target.value);
                          if (Number.isFinite(status)) patchRoute(route.id, { status });
                        }}
                      />
                      <Toggle
                        checked={route.enabled}
                        label="Rota ativa"
                        onChange={(enabled) => patchRoute(route.id, { enabled })}
                      />
                      <IconButton icon={Trash2} label="Excluir rota" onClick={() => store.deleteMockRoute(active.id, route.id)} />
                    </div>
                    <label className="mockServerRoute__bodyLabel">
                      Body de exemplo
                      <textarea
                        className="mockServerRoute__body"
                        value={route.body}
                        onChange={(event) => patchRoute(route.id, { body: event.target.value })}
                        spellCheck={false}
                      />
                    </label>
                    <div className="mockServerRoute__headers">
                      <strong>Headers</strong>
                      <KeyValueEditor
                        compact
                        rows={route.headers}
                        onChange={(headers) => patchRoute(route.id, { headers })}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}
      {isCreateOpen && (
        <PromptDialog
          eyebrow="Mock servers"
          title="Novo mock server"
          label="Nome do server"
          initialValue="Mock local"
          placeholder="Ex.: API de contratos"
          confirmLabel="Criar"
          onClose={() => setIsCreateOpen(false)}
          onConfirm={(name) => {
            store.createMockServer(name);
            setIsCreateOpen(false);
          }}
        />
      )}
      {isDeleteOpen && active && (
        <ConfirmDialog
          eyebrow="Mock servers"
          title="Excluir mock server"
          message={`Excluir “${active.name}” e todas as rotas?`}
          confirmLabel="Excluir"
          danger
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={() => {
            void handleDelete(active.id);
          }}
        />
      )}
    </div>
  );
}
