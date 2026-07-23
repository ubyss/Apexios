import { useRef, useState } from "react";
import { ArrowRight, Boxes, Braces, FileUp, FolderKanban, Globe2, Plus } from "lucide-react";
import { useAppStore } from "../store/AppStore";
import { AppMark, Button } from "./ui";

export function Onboarding() {
  const { finishOnboarding, importCollection } = useAppStore();
  const [name, setName] = useState("Meu workspace");
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = async (file?: File) => {
    if (!file) return;
    importCollection(await file.text());
  };

  return (
    <main className="onboarding">
      <section className="onboarding-shell">
        <div className="onboarding-brand">
          <AppMark size={40} />
          <span>Appxios</span>
        </div>
        <div className="onboarding-copy">
          <span className="eyebrow">API workspace</span>
          <h1>Construa, teste e organize APIs em um só lugar.</h1>
          <p>Um cliente desktop rápido e local para transformar requisições dispersas em fluxos claros, reproduzíveis e prontos para o time.</p>
        </div>
        <div className="onboarding-features">
          <article><span><Braces size={18} /></span><div><strong>Requisições completas</strong><p>Auth, scripts, variáveis e respostas legíveis.</p></div></article>
          <article><span><FolderKanban size={18} /></span><div><strong>Coleções organizadas</strong><p>Importação do Postman, cURL e OpenAPI.</p></div></article>
          <article><span><Globe2 size={18} /></span><div><strong>Ambientes locais</strong><p>Troque contexto sem expor seus segredos.</p></div></article>
        </div>
        <div className="onboarding-actions">
          {creating ? (
            <div className="workspace-create-row">
              <input autoFocus value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => event.key === "Enter" && finishOnboarding(name)} />
              <Button tone="primary" onClick={() => finishOnboarding(name)}>Criar workspace <ArrowRight size={14} /></Button>
            </div>
          ) : (
            <Button tone="primary" onClick={() => finishOnboarding(name)}>Começar <ArrowRight size={14} /></Button>
          )}
          <Button icon={FileUp} onClick={() => fileRef.current?.click()}>Importar arquivo</Button>
          <Button tone="ghost" icon={creating ? Boxes : Plus} onClick={() => setCreating(!creating)}>Criar primeiro workspace</Button>
          <input ref={fileRef} type="file" accept=".json,.curl,.txt,application/json,text/plain" hidden onChange={(event) => handleImport(event.target.files?.[0])} />
        </div>
        <footer><span>Seus dados permanecem neste dispositivo.</span><span>Sem conta necessária</span></footer>
      </section>
      <div className="onboarding-preview" aria-hidden="true">
        <div className="preview-toolbar"><i /><i /><i /></div>
        <div className="preview-grid">
          <aside><div className="preview-logo" /><div className="preview-line wide" /><div className="preview-line" /><div className="preview-line" /><div className="preview-line short" /></aside>
          <div className="preview-content">
            <div className="preview-tabs"><span /><span /><span /></div>
            <div className="preview-url"><b>GET</b><span>https://api.appxios.dev/v1/projects</span><i /></div>
            <div className="preview-subtabs"><span /><span /><span /><span /></div>
            <div className="preview-response"><div /><div /><div /><div /><div /></div>
          </div>
        </div>
      </div>
    </main>
  );
}
