import { Clock3, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import type { AppView } from "../types";
import { useAppStore } from "../store/AppStore";
import { ConfirmDialog } from "./AppDialog";
import { Button, EmptyState, PageHeader, Panel } from "./ui";

export function HistoryView({ navigate }: { navigate: (view: AppView) => void }) {
  const store = useAppStore();
  const [search, setSearch] = useState("");
  const [isClearOpen, setIsClearOpen] = useState(false);
  const entries = store.state.history.filter((item) => (item.requestName + item.url + item.method).toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page history-page">
      <PageHeader
        eyebrow="Execuções"
        title="Histórico"
        description="As últimas 500 requisições ficam armazenadas localmente."
        actions={store.state.history.length ? <Button icon={Trash2} onClick={() => setIsClearOpen(true)}>Limpar histórico</Button> : undefined}
      />
      <Panel className="history-panel">
        <div className="history-toolbar">
          <div className="large-search"><Search size={14} /><input aria-label="Buscar no histórico" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome, método ou URL" /></div>
          <span>{entries.length} execuções</span>
        </div>
        {!entries.length ? (
          <EmptyState icon={Clock3} title={search ? "Nenhum resultado" : "O histórico está vazio"} description={search ? "Tente buscar por outro termo." : "Envie uma requisição e a execução aparecerá aqui."} />
        ) : (
          <div className="history-table">
            <div className="table-head"><span>Método</span><span>Requisição</span><span>Status</span><span>Tempo</span><span>Executado em</span></div>
            {entries.map((entry) => (
              <button key={entry.id} className="history-table__row" title={store.state.requests.some((request) => request.id === entry.requestId) ? "Abrir requisição" : "Esta requisição foi removida"} onClick={() => {
                if (!store.state.requests.some((request) => request.id === entry.requestId)) { store.addToast("info", "Requisição removida", "O registro da execução continua disponível no histórico."); return; }
                store.openRequest(entry.requestId); navigate("workspace");
              }}>
                <span className={`history-table__method method-label method-${entry.method.toLowerCase()}`}>{entry.method}</span>
                <div className="history-table__request"><strong>{entry.requestName}</strong><code>{entry.url}</code></div>
                <span className={`history-status ${entry.status >= 200 && entry.status < 400 ? "ok" : "error"}`}><i />{entry.status || "Falha"}</span>
                <span>{entry.time} ms</span>
                <time>{new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(entry.receivedAt)}</time>
              </button>
            ))}
          </div>
        )}
      </Panel>
      {isClearOpen && (
        <ConfirmDialog
          eyebrow="Histórico"
          title="Limpar histórico"
          message="Limpar todo o histórico? Essa ação não pode ser desfeita."
          confirmLabel="Limpar"
          danger
          onClose={() => setIsClearOpen(false)}
          onConfirm={() => store.clearHistory()}
        />
      )}
    </div>
  );
}
