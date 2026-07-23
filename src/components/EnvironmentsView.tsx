import { AlertTriangle, Globe2, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "../store/AppStore";
import { Button, EmptyState, IconButton, PageHeader, Panel } from "./ui";
import { KeyValueEditor } from "./KeyValueEditor";

export function EnvironmentsView() {
  const store = useAppStore();
  const { state } = store;
  const environments = state.environments.filter((item) => item.workspaceId === state.activeWorkspaceId);
  const active = environments.find((item) => item.id === state.activeEnvironmentId) ?? environments[0];
  const create = () => {
    const name = window.prompt("Nome do ambiente", environments.length === 0 ? "Development" : "Novo ambiente");
    if (name) store.createEnvironment(name);
  };
  return <div className="page environments-page">
    <PageHeader eyebrow="Workspace" title="Ambientes" description="Gerencie variáveis e alterne o contexto das requisições." actions={<Button tone="primary" icon={Plus} onClick={create}>Novo ambiente</Button>} />
    {!environments.length ? <Panel><EmptyState icon={Globe2} title="Nenhum ambiente criado" description="Crie Development, Staging ou Production e use variáveis como {{baseUrl}}." action={<Button tone="primary" icon={Plus} onClick={create}>Criar ambiente</Button>} /></Panel>
      : <div className="environment-layout">
        <Panel className="environment-list"><header><strong>Ambientes</strong><span>{environments.length}</span></header>{environments.map((environment) => <button key={environment.id} className={active?.id === environment.id ? "is-active" : ""} onClick={() => store.setActiveEnvironment(environment.id)}><span className={`env-dot ${environment.name.toLowerCase().includes("prod") ? "prod" : environment.name.toLowerCase().includes("stag") ? "stage" : "dev"}`} /><div><strong>{environment.name}</strong><p>{environment.variables.filter((row) => row.key).length} variáveis</p></div>{state.activeEnvironmentId === environment.id && <small>ATIVO</small>}<MoreHorizontal /></button>)}</Panel>
        {active && <Panel className="environment-editor"><header><div><input value={active.name} onChange={(event) => store.updateEnvironment(active.id, { name: event.target.value })} /><p>Valores são salvos apenas neste dispositivo.</p></div><div><Button onClick={() => store.setActiveEnvironment(active.id)}>{state.activeEnvironmentId === active.id ? "Ambiente ativo" : "Usar ambiente"}</Button><IconButton icon={Trash2} label="Excluir ambiente" onClick={() => {
          if (!state.preferences.confirmDelete || window.confirm(`Excluir o ambiente “${active.name}”?`)) store.deleteEnvironment(active.id);
        }} /></div></header><div className="environment-notice"><AlertTriangle size={13} /> Variáveis secretas são persistidas localmente. Evite exportá-las em coleções compartilhadas.</div><KeyValueEditor rows={active.variables} onChange={(variables) => store.updateEnvironment(active.id, { variables })} /></Panel>}
      </div>}
  </div>;
}
