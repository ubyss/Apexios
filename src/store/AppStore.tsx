import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  ApiRequest,
  ApiResponse,
  Collection,
  Environment,
  HistoryEntry,
  MockRoute,
  MockServer,
  PersistedState,
  Preferences,
  ToastMessage,
  Workspace,
} from "../types";
import { blankRow, initialState, makeMockRoute, makeRequest, noAuth } from "../lib/defaults";
import { createId } from "../lib/id";
import { parseCollectionImport } from "../lib/importExport";
import { isKnownTheme } from "../lib/themes";

const STORAGE_KEY = "apexios:state:v1";
const LEGACY_STORAGE_KEY = "appxios:state:v1";

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return initialState;
    const saved = JSON.parse(raw) as Partial<PersistedState>;
    if (!localStorage.getItem(STORAGE_KEY) && localStorage.getItem(LEGACY_STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, raw);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const preferences = { ...initialState.preferences, ...saved.preferences };
    if (!isKnownTheme(preferences.theme)) {
      preferences.theme = initialState.preferences.theme;
    }
    return {
      ...initialState,
      ...saved,
      mockServers: saved.mockServers ?? [],
      activeMockServerId: saved.activeMockServerId ?? null,
      preferences,
      version: 1,
    };
  } catch {
    return initialState;
  }
}

interface StoreValue {
  state: PersistedState;
  responses: Record<string, ApiResponse>;
  toasts: ToastMessage[];
  finishOnboarding: (workspaceName?: string) => void;
  resetLocalData: () => void;
  createWorkspace: (name: string) => string;
  setActiveWorkspace: (id: string) => void;
  createCollection: (name: string) => string | null;
  updateCollection: (id: string, patch: Partial<Collection>) => void;
  renameCollection: (id: string, name: string) => void;
  duplicateCollection: (id: string) => void;
  deleteCollection: (id: string) => void;
  importCollection: (text: string) => void;
  createFolder: (collectionId: string, parentId?: string | null) => string;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  createRequest: (collectionId?: string, folderId?: string | null) => string | null;
  updateRequest: (id: string, patch: Partial<ApiRequest>) => void;
  duplicateRequest: (id: string) => void;
  deleteRequest: (id: string) => void;
  moveRequest: (requestId: string, folderId: string | null, collectionId: string) => void;
  openRequest: (id: string) => void;
  closeTab: (id: string) => void;
  toggleCollection: (id: string) => void;
  toggleFolder: (id: string) => void;
  createEnvironment: (name: string) => string | null;
  updateEnvironment: (id: string, patch: Partial<Environment>) => void;
  deleteEnvironment: (id: string) => void;
  setActiveEnvironment: (id: string | null) => void;
  createMockServer: (name: string) => string | null;
  updateMockServer: (id: string, patch: Partial<MockServer>) => void;
  deleteMockServer: (id: string) => void;
  setActiveMockServer: (id: string | null) => void;
  addMockRoute: (serverId: string) => string | null;
  updateMockRoute: (serverId: string, routeId: string, patch: Partial<MockRoute>) => void;
  deleteMockRoute: (serverId: string, routeId: string) => void;
  setResponse: (requestId: string, response: ApiResponse) => void;
  addHistory: (entry: HistoryEntry) => void;
  clearHistory: () => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  addToast: (tone: ToastMessage["tone"], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
}

const AppStore = createContext<StoreValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadState);
  const [responses, setResponses] = useState<Record<string, ApiResponse>>({});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(state)), 180);
    return () => clearTimeout(timer);
  }, [state]);

  const addToast = useCallback((tone: ToastMessage["tone"], title: string, message?: string) => {
    const id = createId("toast");
    setToasts((items) => [...items, { id, tone, title, message }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3800);
  }, []);

  const dismissToast = useCallback((id: string) => setToasts((items) => items.filter((item) => item.id !== id)), []);

  const createWorkspace = useCallback((name: string) => {
    const id = createId("ws");
    const now = Date.now();
    const workspace: Workspace = { id, name: name.trim() || "Meu workspace", description: "", createdAt: now, updatedAt: now };
    setState((current) => ({ ...current, workspaces: [...current.workspaces, workspace], activeWorkspaceId: id }));
    return id;
  }, []);

  const finishOnboarding = useCallback((workspaceName = "Meu workspace") => {
    setState((current) => {
      if (current.workspaces.length) return { ...current, onboarded: true };
      const now = Date.now();
      const id = createId("ws");
      const workspace: Workspace = { id, name: workspaceName.trim() || "Meu workspace", description: "", createdAt: now, updatedAt: now };
      return { ...current, onboarded: true, workspaces: [workspace], activeWorkspaceId: id };
    });
  }, []);

  const resetLocalData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({ ...initialState });
    setResponses({});
  }, []);

  const setActiveWorkspace = useCallback((id: string) => {
    setState((current) => {
      const environment = current.environments.find((item) => item.workspaceId === id);
      return { ...current, activeWorkspaceId: id, activeEnvironmentId: environment?.id ?? null, activeRequestId: null, openTabs: [] };
    });
  }, []);

  const createCollection = useCallback((name: string) => {
    const id = createId("col");
    setState((current) => {
      if (!current.activeWorkspaceId) return current;
      const now = Date.now();
      const collection: Collection = {
        id,
        workspaceId: current.activeWorkspaceId,
        name: name.trim() || "Nova coleção",
        description: "",
        icon: null,
        variables: [blankRow()],
        auth: noAuth(),
        createdAt: now,
        updatedAt: now,
      };
      return { ...current, collections: [...current.collections, collection], expandedCollectionIds: [...current.expandedCollectionIds, id] };
    });
    return id;
  }, []);

  const renameCollection = useCallback((id: string, name: string) => {
    setState((current) => ({ ...current, collections: current.collections.map((item) => item.id === id ? { ...item, name, updatedAt: Date.now() } : item) }));
  }, []);

  const updateCollection = useCallback((id: string, patch: Partial<Collection>) => {
    setState((current) => ({ ...current, collections: current.collections.map((item) => item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item) }));
  }, []);

  const duplicateCollection = useCallback((id: string) => {
    setState((current) => {
      const source = current.collections.find((item) => item.id === id);
      if (!source) return current;
      const now = Date.now();
      const collectionId = createId("col");
      const folderMap = new Map<string, string>();
      const sourceFolders = current.folders.filter((item) => item.collectionId === id);
      sourceFolders.forEach((folder) => folderMap.set(folder.id, createId("folder")));
      const folders = sourceFolders.map((folder) => ({ ...folder, id: folderMap.get(folder.id)!, collectionId, parentId: folder.parentId ? folderMap.get(folder.parentId) ?? null : null }));
      const requests = current.requests.filter((item) => item.collectionId === id).map((request) => ({ ...request, id: createId("req"), collectionId, folderId: request.folderId ? folderMap.get(request.folderId) ?? null : null, createdAt: now, updatedAt: now }));
      return {
        ...current,
        collections: [...current.collections, { ...source, id: collectionId, name: `${source.name} — cópia`, createdAt: now, updatedAt: now }],
        folders: [...current.folders, ...folders],
        requests: [...current.requests, ...requests],
      };
    });
    addToast("success", "Coleção duplicada");
  }, [addToast]);

  const deleteCollection = useCallback((id: string) => {
    setState((current) => {
      const requestIds = new Set(current.requests.filter((request) => request.collectionId === id).map((request) => request.id));
      const openTabs = current.openTabs.filter((tab) => !requestIds.has(tab));
      return {
        ...current,
        collections: current.collections.filter((item) => item.id !== id),
        folders: current.folders.filter((item) => item.collectionId !== id),
        requests: current.requests.filter((item) => item.collectionId !== id),
        openTabs,
        activeRequestId: current.activeRequestId && requestIds.has(current.activeRequestId) ? openTabs.at(-1) ?? null : current.activeRequestId,
      };
    });
  }, []);

  const importCollection = useCallback((text: string) => {
    try {
      const workspaceId = state.activeWorkspaceId ?? createId("ws");
      const imported = parseCollectionImport(text, workspaceId);
      setState((current) => {
        const now = Date.now();
        const workspaces = current.workspaces.some((item) => item.id === workspaceId)
          ? current.workspaces
          : [...current.workspaces, { id: workspaceId, name: "Workspace importado", description: "", createdAt: now, updatedAt: now }];
        return {
          ...current,
          onboarded: true,
          workspaces,
          activeWorkspaceId: workspaceId,
          collections: [...current.collections, ...imported.collections],
          folders: [...current.folders, ...imported.folders],
          requests: [...current.requests, ...imported.requests],
          expandedCollectionIds: [...current.expandedCollectionIds, ...imported.collections.map((item) => item.id)],
        };
      });
      addToast("success", "Coleção importada", "Itens e pastas foram adicionados ao workspace.");
    } catch (error) {
      addToast("error", "Não foi possível importar", error instanceof Error ? error.message : "Arquivo inválido");
    }
  }, [addToast, state.activeWorkspaceId]);

  const createFolder = useCallback((collectionId: string, parentId: string | null = null) => {
    const id = createId("folder");
    setState((current) => ({
      ...current,
      folders: [...current.folders, { id, collectionId, parentId, name: "Nova pasta", order: current.folders.filter((item) => item.collectionId === collectionId && item.parentId === parentId).length }],
      expandedCollectionIds: Array.from(new Set([...current.expandedCollectionIds, collectionId])),
      expandedFolderIds: parentId ? Array.from(new Set([...current.expandedFolderIds, parentId])) : current.expandedFolderIds,
    }));
    return id;
  }, []);

  const renameFolder = useCallback((id: string, name: string) => setState((current) => ({ ...current, folders: current.folders.map((item) => item.id === id ? { ...item, name } : item) })), []);

  const deleteFolder = useCallback((id: string) => {
    setState((current) => {
      const descendants = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const folder of current.folders) {
          if (folder.parentId && descendants.has(folder.parentId) && !descendants.has(folder.id)) {
            descendants.add(folder.id);
            changed = true;
          }
        }
      }
      const requestIds = new Set(current.requests.filter((request) => request.folderId && descendants.has(request.folderId)).map((request) => request.id));
      const openTabs = current.openTabs.filter((tab) => !requestIds.has(tab));
      return {
        ...current,
        folders: current.folders.filter((folder) => !descendants.has(folder.id)),
        requests: current.requests.filter((request) => !requestIds.has(request.id)),
        openTabs,
        activeRequestId: current.activeRequestId && requestIds.has(current.activeRequestId) ? openTabs.at(-1) ?? null : current.activeRequestId,
      };
    });
  }, []);

  const createRequest = useCallback((collectionId?: string, folderId: string | null = null) => {
    let createdId: string | null = null;
    setState((current) => {
      const targetCollection = collectionId ?? current.collections.find((item) => item.workspaceId === current.activeWorkspaceId)?.id;
      if (!targetCollection) return current;
      const request = makeRequest(targetCollection, folderId);
      createdId = request.id;
      return {
        ...current,
        requests: [...current.requests, request],
        openTabs: [...current.openTabs, request.id],
        activeRequestId: request.id,
        expandedCollectionIds: Array.from(new Set([...current.expandedCollectionIds, targetCollection])),
      };
    });
    return createdId;
  }, []);

  const updateRequest = useCallback((id: string, patch: Partial<ApiRequest>) => {
    setState((current) => ({ ...current, requests: current.requests.map((request) => request.id === id ? { ...request, ...patch, updatedAt: Date.now() } : request) }));
  }, []);

  const duplicateRequest = useCallback((id: string) => {
    setState((current) => {
      const request = current.requests.find((item) => item.id === id);
      if (!request) return current;
      const clone = { ...structuredClone(request), id: createId("req"), name: `${request.name} — cópia`, createdAt: Date.now(), updatedAt: Date.now() };
      return { ...current, requests: [...current.requests, clone], openTabs: [...current.openTabs, clone.id], activeRequestId: clone.id };
    });
  }, []);

  const deleteRequest = useCallback((id: string) => {
    setState((current) => {
      const openTabs = current.openTabs.filter((tab) => tab !== id);
      return { ...current, requests: current.requests.filter((item) => item.id !== id), openTabs, activeRequestId: current.activeRequestId === id ? openTabs.at(-1) ?? null : current.activeRequestId };
    });
  }, []);

  const moveRequest = useCallback((requestId: string, folderId: string | null, collectionId: string) => {
    setState((current) => ({ ...current, requests: current.requests.map((item) => item.id === requestId ? { ...item, folderId, collectionId, updatedAt: Date.now() } : item) }));
  }, []);

  const openRequest = useCallback((id: string) => setState((current) => ({ ...current, openTabs: current.openTabs.includes(id) ? current.openTabs : [...current.openTabs, id], activeRequestId: id })), []);
  const closeTab = useCallback((id: string) => setState((current) => {
    const index = current.openTabs.indexOf(id);
    const openTabs = current.openTabs.filter((tab) => tab !== id);
    const next = openTabs[Math.max(0, index - 1)] ?? openTabs[0] ?? null;
    return { ...current, openTabs, activeRequestId: current.activeRequestId === id ? next : current.activeRequestId };
  }), []);
  const toggleCollection = useCallback((id: string) => setState((current) => ({ ...current, expandedCollectionIds: current.expandedCollectionIds.includes(id) ? current.expandedCollectionIds.filter((item) => item !== id) : [...current.expandedCollectionIds, id] })), []);
  const toggleFolder = useCallback((id: string) => setState((current) => ({ ...current, expandedFolderIds: current.expandedFolderIds.includes(id) ? current.expandedFolderIds.filter((item) => item !== id) : [...current.expandedFolderIds, id] })), []);

  const createEnvironment = useCallback((name: string) => {
    let id: string | null = null;
    setState((current) => {
      if (!current.activeWorkspaceId) return current;
      id = createId("env");
      const now = Date.now();
      const environment: Environment = { id, workspaceId: current.activeWorkspaceId, name: name.trim() || "Novo ambiente", variables: [blankRow()], createdAt: now, updatedAt: now };
      return { ...current, environments: [...current.environments, environment], activeEnvironmentId: id };
    });
    return id;
  }, []);

  const updateEnvironment = useCallback((id: string, patch: Partial<Environment>) => setState((current) => ({ ...current, environments: current.environments.map((item) => item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item) })), []);
  const deleteEnvironment = useCallback((id: string) => setState((current) => ({ ...current, environments: current.environments.filter((item) => item.id !== id), activeEnvironmentId: current.activeEnvironmentId === id ? null : current.activeEnvironmentId })), []);
  const setActiveEnvironment = useCallback((id: string | null) => setState((current) => ({ ...current, activeEnvironmentId: id })), []);

  const createMockServer = useCallback((name: string) => {
    let id: string | null = null;
    setState((current) => {
      if (!current.activeWorkspaceId) return current;
      id = createId("mock");
      const now = Date.now();
      const usedPorts = new Set(current.mockServers.map((item) => item.port));
      let port = 4010;
      while (usedPorts.has(port)) port += 1;
      const server: MockServer = {
        id,
        workspaceId: current.activeWorkspaceId,
        name: name.trim() || "Novo mock server",
        port,
        routes: [makeMockRoute()],
        createdAt: now,
        updatedAt: now,
      };
      return { ...current, mockServers: [...current.mockServers, server], activeMockServerId: id };
    });
    return id;
  }, []);

  const updateMockServer = useCallback((id: string, patch: Partial<MockServer>) => {
    setState((current) => ({
      ...current,
      mockServers: current.mockServers.map((item) => item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item),
    }));
  }, []);

  const deleteMockServer = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      mockServers: current.mockServers.filter((item) => item.id !== id),
      activeMockServerId: current.activeMockServerId === id ? null : current.activeMockServerId,
    }));
  }, []);

  const setActiveMockServer = useCallback((id: string | null) => setState((current) => ({ ...current, activeMockServerId: id })), []);

  const addMockRoute = useCallback((serverId: string) => {
    const route = makeMockRoute();
    setState((current) => ({
      ...current,
      mockServers: current.mockServers.map((server) => server.id === serverId
        ? { ...server, routes: [...server.routes, route], updatedAt: Date.now() }
        : server),
    }));
    return route.id;
  }, []);

  const updateMockRoute = useCallback((serverId: string, routeId: string, patch: Partial<MockRoute>) => {
    setState((current) => ({
      ...current,
      mockServers: current.mockServers.map((server) => server.id === serverId
        ? {
          ...server,
          routes: server.routes.map((route) => route.id === routeId ? { ...route, ...patch } : route),
          updatedAt: Date.now(),
        }
        : server),
    }));
  }, []);

  const deleteMockRoute = useCallback((serverId: string, routeId: string) => {
    setState((current) => ({
      ...current,
      mockServers: current.mockServers.map((server) => server.id === serverId
        ? { ...server, routes: server.routes.filter((route) => route.id !== routeId), updatedAt: Date.now() }
        : server),
    }));
  }, []);

  const setResponse = useCallback((requestId: string, response: ApiResponse) => setResponses((current) => ({ ...current, [requestId]: response })), []);
  const addHistory = useCallback((entry: HistoryEntry) => setState((current) => current.preferences.saveHistory ? { ...current, history: [entry, ...current.history].slice(0, 500) } : current), []);
  const clearHistory = useCallback(() => setState((current) => ({ ...current, history: [] })), []);
  const updatePreferences = useCallback((patch: Partial<Preferences>) => setState((current) => ({ ...current, preferences: { ...current.preferences, ...patch } })), []);

  const value = useMemo<StoreValue>(() => ({
    state, responses, toasts, finishOnboarding, resetLocalData, createWorkspace, setActiveWorkspace, createCollection, updateCollection,
    renameCollection, duplicateCollection, deleteCollection, importCollection, createFolder, renameFolder, deleteFolder,
    createRequest, updateRequest, duplicateRequest, deleteRequest, moveRequest, openRequest, closeTab, toggleCollection,
    toggleFolder, createEnvironment, updateEnvironment, deleteEnvironment, setActiveEnvironment,
    createMockServer, updateMockServer, deleteMockServer, setActiveMockServer, addMockRoute, updateMockRoute, deleteMockRoute,
    setResponse, addHistory, clearHistory, updatePreferences, addToast, dismissToast,
  }), [state, responses, toasts, finishOnboarding, resetLocalData, createWorkspace, setActiveWorkspace, createCollection, updateCollection,
    renameCollection, duplicateCollection, deleteCollection, importCollection, createFolder, renameFolder, deleteFolder,
    createRequest, updateRequest, duplicateRequest, deleteRequest, moveRequest, openRequest, closeTab, toggleCollection,
    toggleFolder, createEnvironment, updateEnvironment, deleteEnvironment, setActiveEnvironment,
    createMockServer, updateMockServer, deleteMockServer, setActiveMockServer, addMockRoute, updateMockRoute, deleteMockRoute,
    setResponse, addHistory, clearHistory, updatePreferences, addToast, dismissToast]);

  return <AppStore.Provider value={value}>{children}</AppStore.Provider>;
}

export function useAppStore() {
  const store = useContext(AppStore);
  if (!store) throw new Error("useAppStore must be used inside AppStoreProvider");
  return store;
}
