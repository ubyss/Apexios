export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";
export type BodyType = "none" | "json" | "text" | "form-data" | "urlencoded" | "binary" | "graphql";
export type AuthType = "inherit" | "none" | "bearer" | "basic" | "api-key" | "oauth2";
export type AppView = "dashboard" | "workspace" | "history" | "environments" | "mocks" | "settings";

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  description?: string;
  enabled: boolean;
}

export interface RequestAuth {
  type: AuthType;
  token?: string;
  username?: string;
  password?: string;
  key?: string;
  value?: string;
  addTo?: "header" | "query";
}

export interface RequestBody {
  type: BodyType;
  content: string;
  rows: KeyValueRow[];
}

export interface ApiRequest {
  id: string;
  collectionId: string;
  folderId: string | null;
  name: string;
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  auth: RequestAuth;
  body: RequestBody;
  preRequestScript: string;
  testScript: string;
  followRedirects: boolean;
  timeout: number;
  updatedAt: number;
  createdAt: number;
}

export interface FolderNode {
  id: string;
  collectionId: string;
  parentId: string | null;
  name: string;
  order: number;
}

export interface Collection {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  icon?: string | null;
  variables: KeyValueRow[];
  auth: RequestAuth;
  createdAt: number;
  updatedAt: number;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface Environment {
  id: string;
  workspaceId: string;
  name: string;
  variables: KeyValueRow[];
  createdAt: number;
  updatedAt: number;
}

export interface MockRoute {
  id: string;
  method: HttpMethod;
  path: string;
  status: number;
  headers: KeyValueRow[];
  body: string;
  enabled: boolean;
}

export interface MockServer {
  id: string;
  workspaceId: string;
  name: string;
  port: number;
  routes: MockRoute[];
  createdAt: number;
  updatedAt: number;
}

export interface ApiResponse {
  requestId: string;
  status: number;
  statusText: string;
  time: number;
  size: number;
  headers: KeyValueRow[];
  body: string;
  contentType: string;
  receivedAt: number;
}

export interface HistoryEntry extends ApiResponse {
  id: string;
  method: HttpMethod;
  url: string;
  requestName: string;
  environmentId: string | null;
  error?: string;
}

export type ThemePreference =
  | "light"
  | "dark"
  | "system"
  | "catppuccin-latte"
  | "github-light"
  | "rose-pine-dawn"
  | "solarized-light"
  | "lilypichu"
  | "catppuccin-mocha"
  | "nord"
  | "rose-pine"
  | "tokyo-night"
  | "vencord";

export interface Preferences {
  theme: ThemePreference;
  lightPalette?: Exclude<ThemePreference, "system">;
  darkPalette?: Exclude<ThemePreference, "system">;
  fontFamily: "geist-mono" | "inter" | "poppins" | "roboto" | "source-sans";
  fontSize: "14" | "16" | "18";
  confirmDelete: boolean;
  wordWrap: boolean;
  responseZoom: number;
  saveHistory: boolean;
}

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  message?: string;
}

export interface PersistedState {
  version: 1;
  onboarded: boolean;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  collections: Collection[];
  folders: FolderNode[];
  requests: ApiRequest[];
  environments: Environment[];
  activeEnvironmentId: string | null;
  mockServers: MockServer[];
  activeMockServerId: string | null;
  history: HistoryEntry[];
  openTabs: string[];
  activeRequestId: string | null;
  expandedCollectionIds: string[];
  expandedFolderIds: string[];
  preferences: Preferences;
}
