import { useEffect, useRef, useState, type DragEvent } from "react";
import { Braces, FileJson, Terminal, Upload, X } from "lucide-react";
import { useAppStore } from "../store/AppStore";
import { Button, IconButton } from "./ui";
import { useDialogFocus } from "./useDialogFocus";

interface ImportDialogProps {
  onClose: () => void;
}

const SUPPORTED_FORMATS = [
  { label: "cURL", icon: Terminal },
  { label: "Postman", icon: FileJson },
  { label: "OpenAPI JSON", icon: Braces },
  { label: "Apexios", icon: FileJson },
] as const;

export function ImportDialog({ onClose }: ImportDialogProps) {
  const { importCollection, addToast } = useAppStore();
  const dialogRef = useDialogFocus<HTMLElement>();
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const loadFile = async (file?: File) => {
    if (!file) return;
    try {
      setContent(await file.text());
      setFileName(file.name);
    } catch {
      addToast("error", "Não foi possível ler o arquivo", "Selecione o arquivo novamente ou cole o conteúdo.");
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    void loadFile(event.dataTransfer.files[0]);
  };

  const submit = () => {
    if (!content.trim()) return;
    if (importCollection(content)) onClose();
  };

  return <div className="modal-layer" onMouseDown={onClose}>
    <section ref={dialogRef} className="import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title" onMouseDown={(event) => event.stopPropagation()}>
      <header>
        <div><span>Importação</span><h2 id="import-title">Importar requisições</h2></div>
        <IconButton type="button" icon={X} label="Fechar" onClick={onClose} />
      </header>
      <div className="import-modal-body">
        <div className="import-format-list" aria-label="Formatos compatíveis">
          {SUPPORTED_FORMATS.map(({ label, icon: Icon }) => <span key={label}><Icon size={14} />{label}</span>)}
        </div>
        <label htmlFor="import-content">Cole um comando cURL ou o conteúdo JSON</label>
        <textarea id="import-content" autoFocus spellCheck={false} value={content} onChange={(event) => { setContent(event.target.value); setFileName(""); }} placeholder={'curl --request POST "https://api.exemplo.com/users" \\\n  --header "Content-Type: application/json" \\\n  --data \'{"name":"Maria"}\''} />
        <div className="import-file-drop" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
          <Upload size={17} /><span>{fileName || "Arraste um arquivo ou selecione no computador"}</span><Button type="button" onClick={() => fileRef.current?.click()}>Selecionar arquivo</Button>
          <input ref={fileRef} hidden type="file" accept=".json,.curl,.txt,application/json,text/plain" onChange={(event) => void loadFile(event.target.files?.[0])} />
        </div>
        <p>OpenAPI é aceito em JSON. Variáveis e autenticações complexas podem precisar de revisão após a importação.</p>
      </div>
      <footer><Button type="button" onClick={onClose}>Cancelar</Button><Button type="button" tone="primary" disabled={!content.trim()} onClick={submit}>Importar</Button></footer>
    </section>
  </div>;
}
