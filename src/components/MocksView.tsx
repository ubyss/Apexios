import { Plus, ServerCog } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "./ui";

export function MocksView() {
  return <div className="page mocks-page"><PageHeader eyebrow="Ferramentas" title="Mock servers" description="Prepare contratos antes do backend estar disponível." /><Panel className="mock-empty"><EmptyState icon={ServerCog} title="Mock servers estão no roteiro" description="A estrutura desta área está reservada para gerar respostas simuladas a partir das suas coleções, sem prometer uma execução que o MVP ainda não implementa." /></Panel><div className="planned-row"><span><Plus /> Próxima etapa</span><p>Rotas configuráveis, exemplos por status e servidor local controlado pelo Tauri.</p></div></div>;
}
