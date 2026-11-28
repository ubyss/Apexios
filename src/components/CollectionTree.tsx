import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Settings2,
  SquarePen,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Collection, FolderNode } from "../types";
import { readCollectionIcon, readCollectionIconFromDrop, readCollectionIconFromUrl } from "../lib/collectionIcon";
import { downloadText, serializeCollection } from "../lib/importExport";
import { useAppStore } from "../store/AppStore";
import { ConfirmDialog, PromptDialog } from "./AppDialog";
import { Button, IconButton, Select } from "./ui";
import { KeyValueEditor } from "./KeyValueEditor";
import { useDialogFocus } from "./useDialogFocus";

type MenuState = { x: number; y: number; type: "collection" | "folder" | "request"; id: string } | null;
type RenameState = { type: NonNullable<MenuState>["type"]; id: string; name: string } | null;
type DeleteState = { type: NonNullable<MenuState>["type"]; id: string; name: string } | null;

export function CollectionTree({ onNavigate }: { onNavigate: () => void }) {
  const store = useAppStore();
  const { state } = store;
  const [search, setSearch] = useState("");
  const [menu, setMenu] = useState<MenuState>(null);
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [settingsCollectionId, setSettingsCollectionId] = useState<string | null>(null);
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("Nova coleção");
  const [renameTarget, setRenameTarget] = useState<RenameState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteState>(null);
  const collections = state.collections;
  const query = search.trim().toLocaleLowerCase();
  const filteredCollections = collections.filter((collection) => !query || collection.name.toLocaleLowerCase().includes(query)
    || state.requests.some((request) => request.collectionId === collection.id && `${request.name} ${request.method} ${request.url}`.toLocaleLowerCase().includes(query))
    || state.folders.some((folder) => folder.collectionId === collection.id && folder.name.toLocaleLowerCase().includes(query)));

  const openMenu = (event: MouseEvent, type: NonNullable<MenuState>["type"], id: string) => {
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const menuWidth = 168;
    const menuEstimateHeight = 260;
    const gap = 6;
    const isContextMenu = event.type === "contextmenu";
    let x = isContextMenu ? event.clientX : rect.right - menuWidth;
    let y = isContextMenu ? event.clientY : rect.bottom + gap;
    if (y + menuEstimateHeight > window.innerHeight) {
      const anchorTop = isContextMenu ? event.clientY : rect.top;
      y = Math.max(8, anchorTop - menuEstimateHeight - gap);
    }
    if (x + menuWidth > window.innerWidth - 8) x = window.innerWidth - menuWidth - 8;
    x = Math.max(8, x);
    setMenu({ x, y, type, id });
  };

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".context-menu")) return;
      setMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => window.addEventListener("pointerdown", onPointerDown, true), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [menu]);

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

  const applyDelete = (type: NonNullable<MenuState>["type"], id: string) => {
    if (type === "collection") store.deleteCollection(id);
    if (type === "folder") store.deleteFolder(id);
    if (type === "request") store.deleteRequest(id);
  };

  const menuAction = (action: string) => {
    if (!menu) return;
    const { type, id } = menu;
    if (action === "edit" && type === "collection") setEditingCollectionId(id);
    if (action === "rename") {
      const current = type === "collection" ? state.collections.find((item) => item.id === id)?.name : type === "folder" ? state.folders.find((item) => item.id === id)?.name : state.requests.find((item) => item.id === id)?.name;
      if (current) setRenameTarget({ type, id, name: current });
    }
    if (action === "settings" && type === "collection") setSettingsCollectionId(id);
    if (action === "duplicate" && type === "collection") store.duplicateCollection(id);
    if (action === "duplicate" && type === "request") { store.duplicateRequest(id); onNavigate(); }
    if (action === "folder" && type === "collection") store.createFolder(id);
    if (action === "folder" && type === "folder") {
      const folder = state.folders.find((item) => item.id === id);
      if (folder) store.createFolder(folder.collectionId, folder.id);
    }
    if (action === "request") {
      if (type === "collection") { store.createRequest(id, null); onNavigate(); }
      if (type === "folder") {
        const folder = state.folders.find((item) => item.id === id);
        if (folder) { store.createRequest(folder.collectionId, id); onNavigate(); }
      }
    }
    if (action === "export" && type === "collection") {
      const collection = state.collections.find((item) => item.id === id);
      if (collection) downloadText(`${collection.name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.apexios.json`, serializeCollection(collection, state));
    }
    if (action === "delete") {
      const name = type === "collection" ? state.collections.find((item) => item.id === id)?.name : type === "folder" ? state.folders.find((item) => item.id === id)?.name : state.requests.find((item) => item.id === id)?.name;
      if (!state.preferences.confirmDelete) applyDelete(type, id);
      else if (name) setDeleteTarget({ type, id, name });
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
      <div className="tree-search"><Search size={12} /><input aria-label="Filtrar coleções e requisições" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrar coleções e requisições" />{search && <IconButton icon={X} label="Limpar filtro" size="sm" onClick={() => setSearch("")} />}</div>
      <div className="tree-scroll" role="tree" aria-label="Coleções e requisições">
        {!collections.length ? (
          <div className="tree-empty"><FolderPlus size={19} /><strong>Nenhuma coleção</strong><p>Use o botão + acima para agrupar requisições por projeto ou serviço.</p></div>
        ) : !filteredCollections.length ? <div className="tree-empty"><Search size={19} /><strong>Nenhum resultado</strong><p>Tente outro nome, método ou URL.</p></div>
          : filteredCollections.map((collection) => <CollectionBranch key={collection.id} collection={collection} search={query} openMenu={openMenu} onNavigate={onNavigate} />)}
      </div>
      {menu && createPortal(
        <div className="context-menu" style={{ left: menu.x, top: menu.y }} onClick={(event) => event.stopPropagation()}>
          {menu.type === "collection" && <button onClick={() => menuAction("edit")}><SquarePen /> Editar</button>}
          <button onClick={() => menuAction("rename")}><Pencil /> Renomear</button>
          {menu.type === "collection" && <button onClick={() => menuAction("settings")}><Settings2 /> Configurar</button>}
          {menu.type !== "folder" && <button onClick={() => menuAction("duplicate")}><Copy /> Duplicar</button>}
          {menu.type !== "request" && <button onClick={() => menuAction("folder")}><FolderPlus /> {menu.type === "folder" ? "Nova subpasta" : "Nova pasta"}</button>}
          {menu.type !== "request" && <button onClick={() => menuAction("request")}><FilePlus2 /> Nova requisição</button>}
          {menu.type === "collection" && <button onClick={() => menuAction("export")}><Download /> Exportar</button>}
          <span />
          <button className="danger" onClick={() => menuAction("delete")}><Trash2 /> Excluir</button>
        </div>,
        document.body,
      )}
      {isCreatingCollection && <NewCollectionDialog name={newCollectionName} onNameChange={setNewCollectionName} onCreate={createCollection} onClose={() => setIsCreatingCollection(false)} />}
      {editingCollectionId && <CollectionEditDialog onNavigate={onNavigate} collectionId={editingCollectionId} onClose={() => setEditingCollectionId(null)} />}
      {settingsCollectionId && <CollectionSettings collectionId={settingsCollectionId} onClose={() => setSettingsCollectionId(null)} />}
      {renameTarget && (
        <PromptDialog
          eyebrow="Coleções"
          title="Renomear"
          label="Novo nome"
          initialValue={renameTarget.name}
          confirmLabel="Salvar"
          onClose={() => setRenameTarget(null)}
          onConfirm={(next) => {
            if (renameTarget.type === "collection") store.renameCollection(renameTarget.id, next);
            if (renameTarget.type === "folder") store.renameFolder(renameTarget.id, next);
            if (renameTarget.type === "request") store.updateRequest(renameTarget.id, { name: next });
            setRenameTarget(null);
          }}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          eyebrow="Coleções"
          title="Excluir item"
          message={`Excluir “${deleteTarget.name}” e todo o conteúdo relacionado? Essa ação não pode ser desfeita.`}
          confirmLabel="Excluir"
          danger
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => applyDelete(deleteTarget.type, deleteTarget.id)}
        />
      )}
    </div>
  );
}

function CollectionIconMark({ icon, size = 22 }: { icon?: string | null; size?: number }) {
  if (icon) {
    return <span className="collection-icon collection-icon--image" style={{ width: size, height: size }}><img src={icon} alt="" /></span>;
  }
  return <span className="collection-icon" style={{ width: size, height: size }}><FolderOpen /></span>;
}

function NewCollectionDialog({ name, onNameChange, onCreate, onClose }: { name: string; onNameChange: (name: string) => void; onCreate: () => void; onClose: () => void }) {
  const dialogRef = useDialogFocus<HTMLFormElement>();
  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return <div className="modal-layer" onMouseDown={onClose}>
    <form ref={dialogRef} className="collection-create-modal" role="dialog" aria-modal="true" aria-labelledby="new-collection-title" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); onCreate(); }}>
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

function CollectionEditDialog({ collectionId, onClose, onNavigate }: { collectionId: string; onClose: () => void; onNavigate: () => void }) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const store = useAppStore();
  const collection = store.state.collections.find((item) => item.id === collectionId);
  const requests = store.state.requests.filter((item) => item.collectionId === collectionId).sort((a, b) => b.updatedAt - a.updatedAt);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [iconError, setIconError] = useState<string | null>(null);
  const [iconUrl, setIconUrl] = useState("");
  const [isLoadingIconUrl, setIsLoadingIconUrl] = useState(false);
  const titleId = useId();
  const iconUrlId = useId();

  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  if (!collection) return null;

  const applyIconFile = async (file?: File | null) => {
    if (!file) return;
    try {
      const icon = await readCollectionIcon(file);
      store.updateCollection(collection.id, { icon });
      setIconError(null);
    } catch (error) {
      setIconError(error instanceof Error ? error.message : "Não foi possível usar a imagem.");
    }
  };

  const applyIconDrop = async (dataTransfer: DataTransfer) => {
    try {
      const icon = await readCollectionIconFromDrop(dataTransfer);
      store.updateCollection(collection.id, { icon });
      setIconError(null);
    } catch (error) {
      setIconError(error instanceof Error ? error.message : "Não foi possível usar a imagem.");
    }
  };

  const applyIconFromUrl = async () => {
    const trimmed = iconUrl.trim();
    if (!trimmed || isLoadingIconUrl) return;
    setIsLoadingIconUrl(true);
    try {
      const icon = await readCollectionIconFromUrl(trimmed);
      store.updateCollection(collection.id, { icon });
      setIconError(null);
      setIconUrl("");
    } catch (error) {
      setIconError(error instanceof Error ? error.message : "Não foi possível usar a imagem.");
    } finally {
      setIsLoadingIconUrl(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void applyIconDrop(event.dataTransfer);
  };

  return (
    <div className="modal-layer" onMouseDown={onClose}>
      <div ref={dialogRef} className="collectionEdit" role="dialog" aria-modal="true" aria-labelledby={titleId} onMouseDown={(event) => event.stopPropagation()}>
        <header className="collectionEdit__header">
          <div>
            <span className="collectionEdit__eyebrow">Coleção</span>
            <h2 id={titleId} className="collectionEdit__title">Editar coleção</h2>
          </div>
          <IconButton icon={X} label="Fechar" onClick={onClose} />
        </header>
        <div className="collectionEdit__body">
          <section className="collectionEdit__identity">
            <div
              className={`collectionEdit__iconDrop ${isDragging ? "collectionEdit__iconDrop--active" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
            >
              <div className="collectionEdit__iconMain">
                <div className="collectionEdit__iconPreview">
                  {collection.icon ? <img src={collection.icon} alt="" /> : <FolderOpen size={28} strokeWidth={1.5} />}
                </div>
                <div className="collectionEdit__iconCopy">
                  <strong>Ícone da coleção</strong>
                  <p>Arraste uma imagem (arquivo ou da web) ou escolha do computador.</p>
                  <div className="collectionEdit__iconActions">
                    <Button type="button" icon={Upload} onClick={() => fileInputRef.current?.click()}>Selecionar</Button>
                    {collection.icon && <Button type="button" tone="ghost" onClick={() => store.updateCollection(collection.id, { icon: null })}>Remover</Button>}
                  </div>
                </div>
              </div>
              <div className="collectionEdit__iconUrl">
                <label className="collectionEdit__iconUrlLabel" htmlFor={iconUrlId}>Ou cole a URL de uma imagem</label>
                <div className="collectionEdit__iconUrlRow">
                  <input
                    id={iconUrlId}
                    type="url"
                    value={iconUrl}
                    onChange={(event) => setIconUrl(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void applyIconFromUrl();
                      }
                    }}
                    placeholder="https://exemplo.com/icone.png"
                    disabled={isLoadingIconUrl}
                  />
                  <Button type="button" onClick={() => void applyIconFromUrl()} disabled={!iconUrl.trim() || isLoadingIconUrl}>
                    {isLoadingIconUrl ? "Carregando…" : "Aplicar"}
                  </Button>
                </div>
              </div>
              {iconError && <span className="collectionEdit__iconError">{iconError}</span>}
              <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(event) => void applyIconFile(event.target.files?.[0])} />
            </div>
            <label className="collectionEdit__nameField">
              Nome
              <input
                value={collection.name}
                onChange={(event) => store.updateCollection(collection.id, { name: event.target.value })}
                placeholder="Nome da coleção"
              />
            </label>
          </section>
          <section className="collectionEdit__requests">
            <header className="collectionEdit__requestsHeader">
              <div>
                <strong>Requisições</strong>
                <p>{requests.length} na coleção</p>
              </div>
              <Button type="button" icon={Plus} onClick={() => { store.createRequest(collection.id); onClose(); onNavigate(); }}>Nova</Button>
            </header>
            {requests.length ? (
              <div className="collectionEdit__requestList">
                {requests.map((request) => (
                  <button
                    key={request.id}
                    type="button"
                    className="collectionEdit__requestItem"
                    onClick={() => {
                      store.openRequest(request.id);
                      onNavigate();
                      onClose();
                    }}
                  >
                    <span className={`method-mini method-${request.method.toLowerCase()}`}>{request.method.slice(0, 3)}</span>
                    <span className="collectionEdit__requestName">{request.name}</span>
                    <code className="collectionEdit__requestUrl">{request.url || "URL não definida"}</code>
                  </button>
                ))}
              </div>
            ) : (
              <div className="collectionEdit__empty">
                <ImagePlus size={18} />
                <p>Nenhuma requisição ainda. Crie a primeira para começar.</p>
              </div>
            )}
          </section>
        </div>
        <footer className="collectionEdit__footer">
          <Button type="button" onClick={onClose}>Fechar</Button>
          <Button tone="primary" type="button" onClick={onClose}>Concluir</Button>
        </footer>
      </div>
    </div>
  );
}

function CollectionSettings({ collectionId, onClose }: { collectionId: string; onClose: () => void }) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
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
    <div ref={dialogRef} className="collection-modal" role="dialog" aria-modal="true" aria-label="Configuração da coleção" onMouseDown={(event) => event.stopPropagation()}>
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
  if (event.target !== event.currentTarget) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

function CollectionBranch({ collection, search, openMenu, onNavigate }: { collection: Collection; search: string; onNavigate: () => void; openMenu: (event: MouseEvent, type: "collection" | "folder" | "request", id: string) => void }) {
  const store = useAppStore();
  const { state } = store;
  const expanded = state.expandedCollectionIds.includes(collection.id) || !!search;
  const rootFolders = state.folders.filter((item) => item.collectionId === collection.id && !item.parentId).sort((a, b) => a.order - b.order);
  const rootRequests = state.requests.filter((item) => item.collectionId === collection.id && !item.folderId);
  const childSearch = collection.name.toLocaleLowerCase().includes(search) ? "" : search;
  return (
    <div className="tree-collection">
      <div className="tree-node collection-node" role="treeitem" tabIndex={0} aria-expanded={expanded} onKeyDown={(event) => activateTreeNode(event, () => store.toggleCollection(collection.id))} onClick={() => store.toggleCollection(collection.id)} onContextMenu={(event) => openMenu(event, "collection", collection.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        const requestId =
          event.dataTransfer.getData("application/apexios-request") ||
          event.dataTransfer.getData("application/appxios-request");
        if (requestId) store.moveRequest(requestId, null, collection.id);
      }}>
        {expanded ? <ChevronDown /> : <ChevronRight />}
        <CollectionIconMark icon={collection.icon} />
        <strong>{collection.name}</strong>
        <button
          type="button"
          className="tree-more-button"
          title="Opções da coleção"
          aria-label={`Opções de ${collection.name}`}
          onClick={(event) => openMenu(event, "collection", collection.id)}
        >
          <MoreVertical />
        </button>
      </div>
      {expanded && <div className="tree-children">
        {rootFolders.map((folder) => <FolderBranch key={folder.id} folder={folder} search={childSearch} openMenu={openMenu} onNavigate={onNavigate} depth={0} />)}
        {rootRequests.filter((request) => !childSearch || `${request.name} ${request.method} ${request.url}`.toLocaleLowerCase().includes(childSearch)).map((request) => (
          <div key={request.id} className={`tree-node request-node ${state.activeRequestId === request.id ? "is-active" : ""}`} role="treeitem" tabIndex={0} draggable onKeyDown={(event) => activateTreeNode(event, () => { store.openRequest(request.id); onNavigate(); })} onDragStart={(event) => event.dataTransfer.setData("application/apexios-request", request.id)} onClick={() => { store.openRequest(request.id); onNavigate(); }} onContextMenu={(event) => openMenu(event, "request", request.id)}>
            <span className={`method-mini method-${request.method.toLowerCase()}`}>{request.method.slice(0, 3)}</span><span className="request-node__name">{request.name}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}

function FolderBranch({ folder, search, openMenu, depth, onNavigate }: { folder: FolderNode; search: string; onNavigate: () => void; openMenu: (event: MouseEvent, type: "collection" | "folder" | "request", id: string) => void; depth: number }) {
  const store = useAppStore();
  const { state } = store;
  const expanded = state.expandedFolderIds.includes(folder.id) || !!search;
  const folders = state.folders.filter((item) => item.parentId === folder.id).sort((a, b) => a.order - b.order);
  const requests = state.requests.filter((item) => item.folderId === folder.id);
  const childSearch = folder.name.toLocaleLowerCase().includes(search) ? "" : search;
  return (
    <div className="tree-folder" style={{ "--depth": depth } as React.CSSProperties}>
      <div className="tree-node folder-node" role="treeitem" tabIndex={0} aria-expanded={expanded} onKeyDown={(event) => activateTreeNode(event, () => store.toggleFolder(folder.id))} onClick={() => store.toggleFolder(folder.id)} onContextMenu={(event) => openMenu(event, "folder", folder.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.stopPropagation();
        const requestId =
          event.dataTransfer.getData("application/apexios-request") ||
          event.dataTransfer.getData("application/appxios-request");
        if (requestId) store.moveRequest(requestId, folder.id, folder.collectionId);
      }}>
        {expanded ? <ChevronDown /> : <ChevronRight />}<Folder /><span>{folder.name}</span>
      </div>
      {expanded && <div className="tree-children">
        {folders.map((child) => <FolderBranch key={child.id} folder={child} search={childSearch} openMenu={openMenu} onNavigate={onNavigate} depth={depth + 1} />)}
        {requests.filter((request) => !childSearch || `${request.name} ${request.method} ${request.url}`.toLocaleLowerCase().includes(childSearch)).map((request) => (
          <div key={request.id} className={`tree-node request-node ${state.activeRequestId === request.id ? "is-active" : ""}`} role="treeitem" tabIndex={0} draggable onKeyDown={(event) => activateTreeNode(event, () => { store.openRequest(request.id); onNavigate(); })} onDragStart={(event) => event.dataTransfer.setData("application/apexios-request", request.id)} onClick={() => { store.openRequest(request.id); onNavigate(); }} onContextMenu={(event) => openMenu(event, "request", request.id)}>
            <span className={`method-mini method-${request.method.toLowerCase()}`}>{request.method.slice(0, 3)}</span><span className="request-node__name">{request.name}</span>
          </div>
        ))}
      </div>}
    </div>
  );
}
