import { AlertTriangle, Globe2, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "../store/AppStore";
import { ConfirmDialog, PromptDialog } from "./AppDialog";
import { Button, EmptyState, IconButton, PageHeader, Panel } from "./ui";
import { KeyValueEditor } from "./KeyValueEditor";

export function EnvironmentsView() {
  const store = useAppStore();
  const { state } = store;
  const environments = state.environments.filter((item) => item.workspaceId === state.activeWorkspaceId);
  const active = environments.find((item) => item.id === state.activeEnvironmentId) ?? environments[0];
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const openCreate = () => setIsCreateOpen(true);

  const requestDelete = () => {
    if (!active) return;
    if (!state.preferences.confirmDelete) {
      store.deleteEnvironment(active.id);
      return;
    }
    setIsDeleteOpen(true);
  };

  return (
    <div className="page environments-page">
      <PageHeader
        eyebrow="Workspace"
        title="Ambientes"
        description="Gerencie variáveis e alterne o contexto das requisições."
        actions={<Button tone="primary" icon={Plus} onClick={openCreate}>Novo ambiente</Button>}
      />
      {!environments.length ? (
        <Panel>
          <EmptyState
            icon={Globe2}
            title="Nenhum ambiente criado"
            description="Crie Development, Staging ou Production e use variáveis como {{baseUrl}}."
            action={<Button tone="primary" icon={Plus} onClick={openCreate}>Criar ambiente</Button>}
          />
        </Panel>
      ) : (
        <div className="environment-layout">
          <Panel className="environment-list">
            <header><strong>Ambientes</strong><span>{environments.length}</span></header>
            {environments.map((environment) => (
              <button
                key={environment.id}
                className={active?.id === environment.id ? "is-active" : ""}
                onClick={() => store.setActiveEnvironment(environment.id)}
              >
                <span className={`env-dot ${environment.name.toLowerCase().includes("prod") ? "prod" : environment.name.toLowerCase().includes("stag") ? "stage" : "dev"}`} />
                <div>
                  <strong>{environment.name}</strong>
                  <p>{environment.variables.filter((row) => row.key).length} variáveis</p>
                </div>
                {state.activeEnvironmentId === environment.id && <small>ATIVO</small>}
                <MoreHorizontal />
              </button>
            ))}
          </Panel>
          {active && (
            <Panel className="environment-editor">
              <header>
                <div>
                  <input value={active.name} onChange={(event) => store.updateEnvironment(active.id, { name: event.target.value })} />
                  <p>Valores são salvos apenas neste dispositivo.</p>
                </div>
                <div>
                  <Button onClick={() => store.setActiveEnvironment(active.id)}>
                    {state.activeEnvironmentId === active.id ? "Ambiente ativo" : "Usar ambiente"}
                  </Button>
                  <IconButton icon={Trash2} label="Excluir ambiente" onClick={requestDelete} />
                </div>
              </header>
              <div className="environment-notice">
                <AlertTriangle size={13} /> Variáveis secretas são persistidas localmente. Evite exportá-las em coleções compartilhadas.
              </div>
              <KeyValueEditor rows={active.variables} onChange={(variables) => store.updateEnvironment(active.id, { variables })} />
            </Panel>
          )}
        </div>
      )}
      {isCreateOpen && (
        <PromptDialog
          eyebrow="Ambientes"
          title="Novo ambiente"
          label="Nome do ambiente"
          initialValue={environments.length === 0 ? "Development" : "Novo ambiente"}
          placeholder="Ex.: Staging"
          confirmLabel="Criar ambiente"
          onClose={() => setIsCreateOpen(false)}
          onConfirm={(name) => {
            store.createEnvironment(name);
            setIsCreateOpen(false);
          }}
        />
      )}
      {isDeleteOpen && active && (
        <ConfirmDialog
          eyebrow="Ambientes"
          title="Excluir ambiente"
          message={`Excluir o ambiente “${active.name}”? Essa ação não pode ser desfeita.`}
          confirmLabel="Excluir"
          danger
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={() => store.deleteEnvironment(active.id)}
        />
      )}
    </div>
  );
}
