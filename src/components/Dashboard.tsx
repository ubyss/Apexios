import { useState } from "react";
import { ArrowRight, Clock3, FileUp, FolderKanban, Gauge, Plus, Send, Sparkles } from "lucide-react";
import type { AppView } from "../types";
import { useAppStore } from "../store/AppStore";
import { PromptDialog } from "./AppDialog";
import { Button, PageHeader, Panel } from "./ui";
import { ImportDialog } from "./ImportDialog";

const timeAgo = (timestamp: number) => {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  return `há ${Math.floor(hours / 24)} dias`;
};

export function Dashboard({ navigate }: { navigate: (view: AppView) => void }) {
  const store = useAppStore();
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
  const { state } = store;
  const workspaceCollections = state.collections;
  const workspaceRequests = state.requests.filter((request) => workspaceCollections.some((collection) => collection.id === request.collectionId));
  const collections = [...workspaceCollections].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  const recentRequests = [...workspaceRequests].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  const history = state.history.filter((entry) => workspaceRequests.some((request) => request.id === entry.requestId)).slice(0, 5);

  const newRequest = () => {
    let collectionId: string | undefined = state.collections[0]?.id;
    if (!collectionId) collectionId = store.createCollection("Minha primeira coleção") ?? undefined;
    if (collectionId) {
      store.createRequest(collectionId);
      navigate("workspace");
    }
  };

  return (
    <div className="page dashboard-page">
      <PageHeader eyebrow="Visão geral" title="Olá, bem-vindo" description="Acesse suas coleções e continue trabalhando de onde parou." actions={<div className="dashboard-header-actions"><Button icon={FileUp} onClick={() => setIsImportOpen(true)}>Importar</Button><Button tone="primary" icon={Plus} onClick={newRequest}>Nova requisição</Button></div>} />
      <div className="dashboard-stats">
        <div className="dashboard-stat"><span>Coleções</span><FolderKanban /><strong>{workspaceCollections.length}</strong><small>Organize por projeto ou serviço</small></div>
        <div className="dashboard-stat"><span>Requisições</span><Send /><strong>{workspaceRequests.length}</strong><small>Seus endpoints em um só lugar</small></div>
        <div className="dashboard-stat"><span>Ambientes</span><Gauge /><strong>{state.environments.length}</strong><small>Variáveis para cada contexto</small></div>
      </div>
      {!collections.length && !history.length ? (
        <Panel className="welcome-empty">
          <div className="welcome-art"><div className="art-line" /><div className="art-request"><b>GET</b><span>/v1/hello</span><i /></div><div className="art-json"><span>{`{`}</span><em>"message"</em><span>: </span><strong>"Hello Apexios"</strong><span>{`}`}</span></div></div>
          <div><span className="eyebrow"><Sparkles size={11} /> Seu primeiro fluxo</span><h2>Uma API bem organizada começa com uma requisição.</h2><p>Crie uma coleção, configure seu ambiente e mantenha todo o contexto do projeto salvo localmente.</p><Button tone="primary" icon={Plus} onClick={newRequest}>Criar primeira requisição</Button></div>
        </Panel>
      ) : (
        <div className="dashboard-grid">
          <Panel className="recent-panel">
            <header><div><FolderKanban size={15} /><strong>Coleções recentes</strong></div><div className="panel-header-actions"><button onClick={() => setIsCreateCollectionOpen(true)}><Plus /> Nova coleção</button><button onClick={() => navigate("workspace")}>Ver todas <ArrowRight /></button></div></header>
            <div className="recent-list">{collections.map((collection) => <button key={collection.id} onClick={() => navigate("workspace")}><span className={`list-avatar collection-avatar ${collection.icon ? "collection-avatar--image" : ""}`}>{collection.icon ? <img src={collection.icon} alt="" /> : <FolderKanban />}</span><div><strong>{collection.name}</strong><p>{state.requests.filter((item) => item.collectionId === collection.id).length} requisições · atualizado {timeAgo(collection.updatedAt)}</p></div><ArrowRight /></button>)}</div>
          </Panel>
          <Panel className="recent-panel">
            <header><div><Clock3 size={15} /><strong>Últimas execuções</strong></div><button onClick={() => navigate("history")}>Histórico <ArrowRight /></button></header>
            {history.length ? <div className="recent-list execution-list">{history.map((entry) => <button key={entry.id} onClick={() => { store.openRequest(entry.requestId); navigate("workspace"); }}><span className={`method-mini method-${entry.method.toLowerCase()}`}>{entry.method.slice(0, 3)}</span><div><strong>{entry.requestName}</strong><p>{entry.status || "Erro"} · {entry.time} ms · {timeAgo(entry.receivedAt)}</p></div><span className={`health-dot ${entry.status >= 200 && entry.status < 400 ? "ok" : "error"}`} /></button>)}</div> : <div className="panel-empty"><Gauge /><p>Suas execuções aparecerão aqui.</p></div>}
          </Panel>
          <Panel className="recent-panel span-two">
            <header><div><Send size={15} /><strong>Requisições recentes</strong></div></header>
            <div className="request-table"><div className="table-head"><span>Método</span><span>Nome</span><span>Endpoint</span><span>Atualização</span></div>{recentRequests.map((request) => <button key={request.id} onClick={() => { store.openRequest(request.id); navigate("workspace"); }}><span className={`method-label method-${request.method.toLowerCase()}`}>{request.method}</span><strong>{request.name}</strong><code>{request.url || "URL não definida"}</code><span>{timeAgo(request.updatedAt)}</span></button>)}</div>
          </Panel>
        </div>
      )}
      {isImportOpen && <ImportDialog onClose={() => setIsImportOpen(false)} />}
      {isCreateCollectionOpen && (
        <PromptDialog
          eyebrow="Coleções"
          title="Nova coleção"
          label="Nome da coleção"
          initialValue="Nova coleção"
          placeholder="Ex.: API principal"
          confirmLabel="Criar coleção"
          onClose={() => setIsCreateCollectionOpen(false)}
          onConfirm={(name) => {
            store.createCollection(name);
            setIsCreateCollectionOpen(false);
            navigate("workspace");
          }}
        />
      )}
    </div>
  );
}
