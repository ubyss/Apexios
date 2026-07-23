import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import type { Collection, FolderNode } from "../types";
import { downloadText, serializeCollection } from "../lib/importExport";
import { useAppStore } from "../store/AppStore";
import { Button, IconButton, Select } from "./ui";
import { KeyValueEditor } from "./KeyValueEditor";

type MenuState = { x: number; y: number; type: "collection" | "folder" | "request"; id: string } | null;

export function CollectionTree() {
  const store = useAppStore();
  const { state } = store;
  const [search, setSearch] = useState("");
  const [menu, setMenu] = useState<MenuState>(null);
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("Nova coleção");
  const collections = useMemo(() => state.collections.filter((item) => item.workspaceId === state.activeWorkspaceId), [state.collections, state.activeWorkspaceId]);

  const openMenu = (event: MouseEvent, type: NonNullable<MenuState>["type"], id: string) => {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ x: event.clientX, y: event.clientY, type, id });
  };

  const makeCollection = () => {
    setNewCollectionName("Nova coleção");
    setIsCreatingCollection(true);
  };

  const createCollection = () => {
    const name = newCollectionName.trim();
    if (!name) return;
    store.createCollection(name);
    setIsCreatingCollection(false);
  };

  const menuAction = (action: string) => {
    if (!menu) return;
    const { type, id } = menu;
    if (action === "rename") {
      const current = type === "collection" ? state.collections.find((item) => item.id === id)?.name : type === "folder" ? state.folders.find((item) => item.id === id)?.name : state.requests.find((item) => item.id === id)?.name;
      const next = window.prompt("Novo nome", current);
      if (next && type === "collection") store.renameCollection(id, next);
      if (next && type === "folder") store.renameFolder(id, next);
      if (next && type === "request") store.updateRequest(id, { name: next });
    }
    if (action === "settings" && type === "collection") setEditingCollectionId(id);
    if (action === "duplicate" && type === "collection") store.duplicateCollection(id);
    if (action === "duplicate" && type === "request") store.duplicateRequest(id);
    if (action === "folder" && type === "collection") store.createFolder(id);
    if (action === "folder" && type === "folder") {
      const folder = state.folders.find((item) => item.id === id);
      if (folder) store.createFolder(folder.collectionId, folder.id);
    }
    if (action === "request") {
      if (type === "collection") store.createRequest(id, null);
      if (type === "folder") {
        const folder = state.folders.find((item) => item.id === id);
        if (folder) store.createRequest(folder.collectionId, id);
      }
    }
    if (action === "export" && type === "collection") {
      const collection = state.collections.find((item) => item.id === id);
      if (collection) downloadText(`${collection.name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.appxios.json`, serializeCollection(collection, state));
    }
    if (action === "delete") {
      const shouldConfirm = !state.preferences.confirmDelete || window.confirm("Excluir este item e todo o conteúdo relacionado? Essa ação não pode ser desfeita.");
      if (shouldConfirm && type === "collection") store.deleteCollection(id);
      if (shouldConfirm && type === "folder") store.deleteFolder(id);
      if (shouldConfirm && type === "request") store.deleteRequest(id);
    }
    setMenu(null);
  };

  return (
    <div className="collections-pane" onClick={() => setMenu(null)}>
      <div className="context-heading">
        <div><span>Coleções</span><small>{collections.length}</small></div>
        <button className="collection-add-button" type="button" onClick={makeCollection} aria-label="Adicionar coleção">
          <Plus size={14} strokeWidth={1.8} />
          <span>Nova</span>
        </button>
      </div>
      <div className="tree-search"><Search size={12} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrar coleções" /></div>
      <div className="tree-scroll" role="tree" aria-label="Coleções e requisições">
        {!collections.length ? (
          <div className="tree-empty"><FolderPlus size={19} /><strong>Nenhuma coleção</strong><p>Use o botão abaixo para agrupar requisições por projeto ou serviço.</p></div>
        ) : collections.map((collection) => <CollectionBranch key={collection.id} collection={collection} search={search} openMenu={openMenu} />)}
      </div>
      {menu && (
        <div className="context-menu" style={{ left: menu.x, top: menu.y }} onClick={(event) => event.stopPropagation()}>
          <button onClick={() => menuAction("rename")}><Pencil /> Renomear</button>
          {menu.type === "collection" && <button onClick={() => menuAction("settings")}><Settings2 /> Configurar</button>}
          {menu.type !== "folder" && <button onClick={() => menuAction("duplicate")}><Copy /> Duplicar</button>}
          {menu.type !== "request" && <button onClick={() => menuAction("folder")}><FolderPlus /> {menu.type === "folder" ? "Nova subpasta" : "Nova pasta"}</button>}
          {menu.type !== "request" && <button onClick={() => menuAction("request")}><FilePlus2 /> Nova requisição</button>}
          {menu.type === "collection" && <button onClick={() => menuAction("export")}><Download /> Exportar</button>}
          <span />
          <button className="danger" onClick={() => menuAction("delete")}><Trash2 /> Excluir</button>
        </div>
      )}
      {isCreatingCollection && <NewCollectionDialog name={newCollectionName} onNameChange={setNewCollectionName} onCreate={createCollection} onClose={() => setIsCreatingCollection(false)} />}
      {editingCollectionId && <CollectionSettings collectionId={editingCollectionId} onClose={() => setEditingCollectionId(null)} />}
    </div>
  );
}

function NewCollectionDialog({ name, onNameChange, onCreate, onClose }: { name: string; onNameChange: (name: string) => void; onCreate: () => void; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return <div className="modal-layer" onMouseDown={onClose}>
    <form className="collection-create-modal" role="dialog" aria-modal="true" aria-labelledby="new-collection-title" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); onCreate(); }}>
      <header>
        <div><span>Nova coleção</span><h2 id="new-collection-title">Adicionar coleção</h2></div>
        <IconButton type="button" icon={X} label="Fechar" onClick={onClose} />
      </header>
      <div className="collection-create-body">
        <label htmlFor="new-collection-name">Nome da coleção</label>
        <input id="new-collection-name" autoFocus value={name} onChange={(event) => onNameChange(event.target.value)} onFocus={(event) => event.currentTarget.select()} placeholder="Ex.: API principal" />
        <p>Use coleções para organizar requisições relacionadas.</p>
      </div>
      <footer><Button type="button" onClick={onClose}>Cancelar</Button><Button tone="primary" type="submit" disabled={!name.trim()}>Adicionar coleção</Button></footer>
    </form>
  </div>;
}

function CollectionSettings({ collectionId, onClose }: { collectionId: string; onClose: () => void }) {
  const store = useAppStore();
  const collection = store.state.collections.find((item) => item.id === collectionId);
  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  if (!collection) return null;
  const auth = collection.auth;
  const updateAuth = (patch: Partial<typeof auth>) => store.updateCollection(collection.id, { auth: { ...auth, ...patch } });
  return <div className="modal-layer" onMouseDown={onClose}>
    <div className="collection-modal" role="dialog" aria-modal="true" aria-label="Configuração da coleção" onMouseDown={(event) => event.stopPropagation()}>
      <header><div><span>Configuração da coleção</span><input value={collection.name} onChange={(event) => store.updateCollection(collection.id, { name: event.target.value })} /></div><IconButton icon={X} label="Fechar" onClick={onClose} /></header>
      <div className="modal-scroll">
        <label className="modal-field"><span>Descrição</span><textarea value={collection.description} onChange={(event) => store.updateCollection(collection.id, { description: event.target.value })} placeholder="Contexto e objetivo desta coleção" /></label>
        <section className="modal-section"><div><strong>Variáveis da coleção</strong><p>Disponíveis em todas as requisições desta coleção.</p></div><KeyValueEditor compact rows={collection.variables} onChange={(variables) => store.updateCollection(collection.id, { variables })} /></section>
        <section className="modal-section"><div><strong>Autenticação herdável</strong><p>Requisições em “Herdar da coleção” usam estes dados.</p></div>
          <div className="collection-auth"><Select value={auth.type} ariaLabel="Autenticação da coleção" options={[{ value: "none", label: "No Auth" }, { value: "bearer", label: "Bearer Token" }, { value: "basic", label: "Basic Auth" }, { value: "api-key", label: "API Key" }]} onChange={(type) => updateAuth({ type })} />
          {auth.type === "bearer" && <input value={auth.token ?? ""} onChange={(event) => updateAuth({ token: event.target.value })} placeholder="Token ou {{variável}}" />}
          {auth.type === "basic" && <><input value={auth.username ?? ""} onChange={(event) => updateAuth({ username: event.target.value })} placeholder="Usuário" /><input type="password" value={auth.password ?? ""} onChange={(event) => updateAuth({ password: event.target.value })} placeholder="Senha" /></>}
          {auth.type === "api-key" && <><input value={auth.key ?? ""} onChange={(event) => updateAuth({ key: event.target.value })} placeholder="Nome da chave" /><input value={auth.value ?? ""} onChange={(event) => updateAuth({ value: event.target.value })} placeholder="Valor" /><Select value={auth.addTo ?? "header"} ariaLabel="Destino da API Key" options={[{ value: "header", label: "Header" }, { value: "query", label: "Query" }]} onChange={(addTo) => updateAuth({ addTo })} /></>}
          </div>
        </section>
      </div>
      <footer><span>Alterações salvas automaticamente</span><Button tone="primary" onClick={onClose}>Concluir</Button></footer>
    </div>
  </div>;
}

function activateTreeNode(event: KeyboardEvent, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

function CollectionBranch({ collection, search, openMenu }: { collection: Collection; search: string; openMenu: (event: MouseEvent, type: "collection" | "folder" | "request", id: string) => void }) {
  const store = useAppStore();
  const { state } = store;
  const expanded = state.expandedCollectionIds.includes(collection.id) || !!search;
  const rootFolders = state.folders.filter((item) => item.collectionId === collection.id && !item.parentId).sort((a, b) => a.order - b.order);
  const rootRequests = state.requests.filter((item) => item.collectionId === collection.id && !item.folderId);
  const hasMatch = !search || collection.name.toLowerCase().includes(search.toLowerCase()) || state.requests.some((item) => item.collectionId === collection.id && (item.name + item.url).toLowerCase().includes(search.toLowerCase()));
  if (!hasMatch) return null;
  return (
    <div className="tree-collection">
      <div className="tree-node collection-node" role="treeitem" tabIndex={0} aria-expanded={expanded} onKeyDown={(event) => activateTreeNode(event, () => store.toggleCollection(collection.id))} onClick={() => store.toggleCollection(collection.id)} onContextMenu={(event) => openMenu(event, "collection", collection.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        const requestId = event.dataTransfer.getData("application/appxios-request");
        if (requestId) store.moveRequest(requestId, null, collection.id);
      }}>
        {expanded ? <ChevronDown /> : <ChevronRight />}<span className="collection-icon"><FolderOpen /></span><strong>{collection.name}</strong><small>{state.requests.filter((item) => item.collectionId === collection.id).length}</small><button type="button" className="tree-quick-add" title="Adicionar requisição" aria-label={`Adicionar requisição em ${collection.name}`} onClick={(event) => { event.stopPropagation(); store.createRequest(collection.id); }}><FilePlus2 /></button>
      </div>
      {expanded && <div className="tree-children">
        {rootFolders.map((folder) => <FolderBranch key={folder.id} folder={folder} search={search} openMenu={openMenu} depth={0} />)}
        {rootRequests.filter((request) => !search || (request.name + request.url).toLowerCase().includes(search.toLowerCase())).map((request) => (
          <div key={request.id} className={`tree-node request-node ${state.activeRequestId === request.id ? "is-active" : ""}`} role="treeitem" tabIndex={0} draggable onKeyDown={(event) => activateTreeNode(event, () => store.openRequest(request.id))} onDragStart={(event) => event.dataTransfer.setData("application/appxios-request", request.id)} onClick={() => store.openRequest(request.id)} onContextMenu={(event) => openMenu(event, "request", request.id)}>
            <span className={`method-mini method-${request.method.toLowerCase()}`}>{request.method.slice(0, 3)}</span><span>{request.name}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}

function FolderBranch({ folder, search, openMenu, depth }: { folder: FolderNode; search: string; openMenu: (event: MouseEvent, type: "collection" | "folder" | "request", id: string) => void; depth: number }) {
  const store = useAppStore();
  const { state } = store;
  const expanded = state.expandedFolderIds.includes(folder.id) || !!search;
  const folders = state.folders.filter((item) => item.parentId === folder.id).sort((a, b) => a.order - b.order);
  const requests = state.requests.filter((item) => item.folderId === folder.id);
  return (
    <div className="tree-folder" style={{ "--depth": depth } as React.CSSProperties}>
      <div className="tree-node folder-node" role="treeitem" tabIndex={0} aria-expanded={expanded} onKeyDown={(event) => activateTreeNode(event, () => store.toggleFolder(folder.id))} onClick={() => store.toggleFolder(folder.id)} onContextMenu={(event) => openMenu(event, "folder", folder.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.stopPropagation();
        const requestId = event.dataTransfer.getData("application/appxios-request");
        if (requestId) store.moveRequest(requestId, folder.id, folder.collectionId);
      }}>
        {expanded ? <ChevronDown /> : <ChevronRight />}<Folder /><span>{folder.name}</span><small>{requests.length}</small>
      </div>
      {expanded && <div className="tree-children">
        {folders.map((child) => <FolderBranch key={child.id} folder={child} search={search} openMenu={openMenu} depth={depth + 1} />)}
        {requests.filter((request) => !search || (request.name + request.url).toLowerCase().includes(search.toLowerCase())).map((request) => (
          <div key={request.id} className={`tree-node request-node ${state.activeRequestId === request.id ? "is-active" : ""}`} role="treeitem" tabIndex={0} draggable onKeyDown={(event) => activateTreeNode(event, () => store.openRequest(request.id))} onDragStart={(event) => event.dataTransfer.setData("application/appxios-request", request.id)} onClick={() => store.openRequest(request.id)} onContextMenu={(event) => openMenu(event, "request", request.id)}>
            <span className={`method-mini method-${request.method.toLowerCase()}`}>{request.method.slice(0, 3)}</span><span>{request.name}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}
