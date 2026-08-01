import type { ApiRequest, KeyValueRow, MockRoute, PersistedState, RequestAuth } from "../types";
import { createId } from "./id";

export const blankRow = (): KeyValueRow => ({ id: createId("row"), key: "", value: "", description: "", enabled: true });
export const noAuth = (): RequestAuth => ({ type: "none" });

export function makeMockRoute(): MockRoute {
  return {
    id: createId("mock-route"),
    method: "GET",
    path: "/",
    status: 200,
    headers: [{ id: createId("row"), key: "Content-Type", value: "application/json", description: "", enabled: true }],
    body: '{\n  "ok": true\n}',
    enabled: true,
  };
}

export function makeRequest(collectionId: string, folderId: string | null = null): ApiRequest {
  const now = Date.now();
  return {
    id: createId("req"),
    collectionId,
    folderId,
    name: "Nova requisição",
    method: "GET",
    url: "",
    params: [blankRow()],
    headers: [blankRow()],
    auth: { type: "inherit" },
    body: { type: "none", content: "", rows: [blankRow()] },
    preRequestScript: "",
    testScript: "",
    followRedirects: true,
    timeout: 30000,
    createdAt: now,
    updatedAt: now,
  };
}

export const initialState: PersistedState = {
  version: 1,
  onboarded: false,
  workspaces: [],
  activeWorkspaceId: null,
  collections: [],
  folders: [],
  requests: [],
  environments: [],
  activeEnvironmentId: null,
  mockServers: [],
  activeMockServerId: null,
  history: [],
  openTabs: [],
  activeRequestId: null,
  expandedCollectionIds: [],
  expandedFolderIds: [],
  preferences: {
    theme: "light",
    fontFamily: "geist-mono",
    fontSize: "16",
    confirmDelete: true,
    wordWrap: true,
    responseZoom: 13,
    saveHistory: true,
  },
};
