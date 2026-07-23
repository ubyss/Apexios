import { Clock3, Database, Gauge, Globe2, Keyboard, ServerCog, Settings, ShieldCheck } from "lucide-react";
import type { AppView } from "../types";

const items: Record<Exclude<AppView, "workspace">, Array<{ label: string; icon: typeof Gauge }>> = {
  dashboard: [{ label: "Visão geral", icon: Gauge }, { label: "Atividade recente", icon: Clock3 }],
  history: [{ label: "Todas as execuções", icon: Clock3 }, { label: "Armazenamento local", icon: Database }],
  environments: [{ label: "Ambientes", icon: Globe2 }, { label: "Variáveis globais", icon: Database }],
  mocks: [{ label: "Mock servers", icon: ServerCog }],
  settings: [{ label: "Geral", icon: Settings }, { label: "Segurança", icon: ShieldCheck }, { label: "Atalhos", icon: Keyboard }],
};

export function ContextNav({ view }: { view: Exclude<AppView, "workspace"> }) {
  return <div className="context-nav"><label>{({ dashboard: "Início", history: "Histórico", environments: "Ambientes", mocks: "Mock servers", settings: "Configurações" } as Record<string, string>)[view]}</label>{items[view].map(({ label, icon: Icon }, index) => <div key={label} className={`context-nav-item ${index === 0 ? "is-active" : ""}`}><Icon size={14} /><span>{label}</span></div>)}</div>;
}
