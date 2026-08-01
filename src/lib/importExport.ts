import type { ApiRequest, BodyType, Collection, FolderNode, HttpMethod, KeyValueRow, PersistedState, RequestAuth } from "../types";
import { blankRow, makeRequest, noAuth } from "./defaults";
import { createId } from "./id";

interface ImportResult {
  collections: Collection[];
  folders: FolderNode[];
  requests: ApiRequest[];
}

const asRows = (items: Array<{ key?: string; value?: string; description?: string; disabled?: boolean }> = []): KeyValueRow[] =>
  items.length
    ? items.map((item) => ({ id: createId("row"), key: item.key ?? "", value: item.value ?? "", description: item.description ?? "", enabled: !item.disabled }))
    : [blankRow()];

function postmanUrl(raw: unknown): { url: string; params: KeyValueRow[] } {
  if (typeof raw === "string") return { url: raw, params: [blankRow()] };
  const value = raw as { raw?: string; query?: Array<{ key?: string; value?: string; description?: string; disabled?: boolean }> } | undefined;
  const full = value?.raw ?? "";
  const clean = full.split("?")[0];
  return { url: clean, params: asRows(value?.query) };
}

function convertPostmanRequest(raw: any, collectionId: string, folderId: string | null): ApiRequest {
  const converted = makeRequest(collectionId, folderId);
  const request = raw.request ?? {};
  const { url, params } = postmanUrl(request.url);
  const mode = request.body?.mode;
  const bodyType = mode === "raw" ? (request.body?.options?.raw?.language === "json" ? "json" : "text") : mode === "urlencoded" ? "urlencoded" : mode === "formdata" ? "form-data" : "none";
  return {
    ...converted,
    name: raw.name || "Requisição importada",
    method: request.method || "GET",
    url,
    params,
    headers: asRows(request.header),
    body: {
      type: bodyType,
      content: request.body?.raw ?? "",
      rows: asRows(request.body?.urlencoded ?? request.body?.formdata),
    },
  };
}

function importPostman(data: any, workspaceId: string): ImportResult {
  const now = Date.now();
  const collectionId = createId("col");
  const collection: Collection = {
    id: collectionId,
    workspaceId,
    name: data.info?.name || "Coleção importada",
    description: typeof data.info?.description === "string" ? data.info.description : "Importada do Postman",
    variables: asRows(data.variable),
    auth: noAuth(),
    createdAt: now,
    updatedAt: now,
  };
  const folders: FolderNode[] = [];
  const requests: ApiRequest[] = [];

  const walk = (items: any[] = [], parentId: string | null = null) => {
    items.forEach((item, order) => {
      if (Array.isArray(item.item)) {
        const folderId = createId("folder");
        folders.push({ id: folderId, collectionId, parentId, name: item.name || "Pasta", order });
        walk(item.item, folderId);
      } else if (item.request) {
        requests.push(convertPostmanRequest(item, collectionId, parentId));
      }
    });
  };
  walk(data.item);
  return { collections: [collection], folders, requests };
}

const HTTP_METHODS = new Set<HttpMethod>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function tokenizeCommand(command: string): string[] {
  const normalized = command.replace(/\\\s*\r?\n/g, " ").replace(/\^\s*\r?\n/g, " ").trim();
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  let escaped = false;
  for (const character of normalized) {
    if (escaped) {
      current += character;
      escaped = false;
      continue;
    }
    if (character === "\\" && quote !== "'") {
      escaped = true;
      continue;
    }
    if (character === "'" || character === '"') {
      if (!quote) quote = character;
      else if (quote === character) quote = null;
      else current += character;
      continue;
    }
    if (/\s/.test(character) && !quote) {
      if (current) tokens.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  if (current) tokens.push(current);
  return tokens;
}

function splitUrl(rawUrl: string): { url: string; params: KeyValueRow[] } {
  const [url, query = ""] = rawUrl.split("?", 2);
  if (!query) return { url: rawUrl, params: [blankRow()] };
  const params = Array.from(new URLSearchParams(query).entries()).map(([key, value]) => ({ id: createId("row"), key, value, description: "", enabled: true }));
  return { url, params: params.length ? params : [blankRow()] };
}

function requestNameFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.pathname.split("/").filter(Boolean).at(-1) || parsed.hostname || "Requisição importada";
  } catch {
    return "Requisição importada";
  }
}

function importCurl(command: string, workspaceId: string): ImportResult {
  const tokens = tokenizeCommand(command);
  if (!/^curl(?:\.exe)?$/i.test(tokens[0] ?? "")) throw new Error("O comando precisa começar com curl.");
  let method: HttpMethod | undefined;
  let rawUrl = "";
  let body = "";
  let user = "";
  const headerItems: Array<{ key: string; value: string }> = [];

  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = () => tokens[++index] ?? "";
    if (token === "-X" || token === "--request") {
      const candidate = next().toUpperCase() as HttpMethod;
      if (HTTP_METHODS.has(candidate)) method = candidate;
    } else if (token.startsWith("--request=")) {
      const candidate = token.slice(10).toUpperCase() as HttpMethod;
      if (HTTP_METHODS.has(candidate)) method = candidate;
    } else if (token === "-H" || token === "--header") {
      const header = next();
      const separator = header.indexOf(":");
      if (separator > 0) headerItems.push({ key: header.slice(0, separator).trim(), value: header.slice(separator + 1).trim() });
    } else if (token === "-d" || token === "--data" || token === "--data-raw" || token === "--data-binary" || token === "--data-urlencode") {
      body = next();
    } else if (token === "-u" || token === "--user") {
      user = next();
    } else if (token === "--url") {
      rawUrl = next();
    } else if (token.startsWith("--url=")) {
      rawUrl = token.slice(6);
    } else if (!token.startsWith("-") && /^https?:\/\//i.test(token)) {
      rawUrl = token;
    }
  }

  if (!rawUrl) throw new Error("Nenhuma URL foi encontrada no comando cURL.");
  const contentType = headerItems.find((header) => header.key.toLowerCase() === "content-type")?.value.toLowerCase() ?? "";
  let bodyType: BodyType = "none";
  let bodyRows = [blankRow()];
  if (body) {
    if (contentType.includes("json")) bodyType = "json";
    else if (contentType.includes("x-www-form-urlencoded")) {
      bodyType = "urlencoded";
      bodyRows = Array.from(new URLSearchParams(body).entries()).map(([key, value]) => ({ id: createId("row"), key, value, description: "", enabled: true }));
    } else bodyType = "text";
  }
  const auth: RequestAuth = user
    ? { type: "basic", username: user.split(":", 1)[0], password: user.includes(":") ? user.slice(user.indexOf(":") + 1) : "" }
    : { type: "inherit" };
  const now = Date.now();
  const collectionId = createId("col");
  const { url, params } = splitUrl(rawUrl);
  const request = makeRequest(collectionId);
  request.name = requestNameFromUrl(rawUrl);
  request.method = method ?? (body ? "POST" : "GET");
  request.url = url;
  request.params = params;
  request.headers = asRows(headerItems);
  request.auth = auth;
  request.body = { type: bodyType, content: bodyType === "urlencoded" ? "" : body, rows: bodyRows };
  return {
    collections: [{ id: collectionId, workspaceId, name: "Importado via cURL", description: "Requisição importada de um comando cURL.", variables: [blankRow()], auth: noAuth(), createdAt: now, updatedAt: now }],
    folders: [],
    requests: [request],
  };
}

function importOpenApi(data: any, workspaceId: string): ImportResult {
  const now = Date.now();
  const collectionId = createId("col");
  const baseUrl = data.servers?.[0]?.url ?? (data.host ? `${data.schemes?.[0] ?? "https"}://${data.host}${data.basePath ?? ""}` : "");
  const requests: ApiRequest[] = [];
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"] as const;
  for (const [path, pathItem] of Object.entries<any>(data.paths ?? {})) {
    for (const method of methods) {
      const operation = pathItem?.[method];
      if (!operation) continue;
      const request = makeRequest(collectionId);
      const parameters = [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])];
      const query = parameters.filter((item: any) => item.in === "query").map((item: any) => ({ key: item.name, value: item.example ?? item.schema?.default ?? "", description: item.description ?? "" }));
      const headers = parameters.filter((item: any) => item.in === "header").map((item: any) => ({ key: item.name, value: item.example ?? item.schema?.default ?? "", description: item.description ?? "" }));
      const jsonContent = operation.requestBody?.content?.["application/json"];
      const example = jsonContent?.example ?? jsonContent?.schema?.example;
      request.name = operation.summary ?? operation.operationId ?? `${method.toUpperCase()} ${path}`;
      request.method = method.toUpperCase() as HttpMethod;
      request.url = `${baseUrl}${path}`;
      request.params = asRows(query);
      request.headers = asRows(headers);
      if (jsonContent) request.body = { type: "json", content: example === undefined ? "" : JSON.stringify(example, null, 2), rows: [blankRow()] };
      requests.push(request);
    }
  }
  if (!requests.length) throw new Error("O documento OpenAPI não possui operações importáveis.");
  return {
    collections: [{ id: collectionId, workspaceId, name: data.info?.title ?? "OpenAPI importada", description: data.info?.description ?? "Importada de uma especificação OpenAPI.", variables: [blankRow()], auth: noAuth(), createdAt: now, updatedAt: now }],
    folders: [],
    requests,
  };
}

export function parseCollectionImport(text: string, workspaceId: string): ImportResult {
  const source = text.replace(/^\uFEFF/, "").trim();
  if (/^curl(?:\.exe)?\s/i.test(source)) return importCurl(source, workspaceId);
  const data = JSON.parse(source);
  if (data?.openapi || data?.swagger) return importOpenApi(data, workspaceId);
  if (data?.info?.schema?.includes("schema.getpostman.com") || (data?.info && Array.isArray(data?.item))) {
    return importPostman(data, workspaceId);
  }
  if ((data?.format === "apexios.collection.v1" || data?.format === "appxios.collection.v1") && data.collection) {
    const collectionId = createId("col");
    const folderMap = new Map<string, string>();
    for (const folder of data.folders ?? []) folderMap.set(folder.id, createId("folder"));
    const now = Date.now();
    return {
      collections: [{ ...data.collection, id: collectionId, workspaceId, createdAt: now, updatedAt: now }],
      folders: (data.folders ?? []).map((folder: FolderNode) => ({
        ...folder,
        id: folderMap.get(folder.id)!,
        collectionId,
        parentId: folder.parentId ? folderMap.get(folder.parentId) ?? null : null,
      })),
      requests: (data.requests ?? []).map((request: ApiRequest) => ({
        ...request,
        id: createId("req"),
        collectionId,
        folderId: request.folderId ? folderMap.get(request.folderId) ?? null : null,
        createdAt: now,
        updatedAt: now,
      })),
    };
  }
  throw new Error("Formato não reconhecido. Use cURL, Apexios, Postman v2.1 ou OpenAPI em JSON.");
}

export function serializeCollection(collection: Collection, state: PersistedState) {
  return JSON.stringify(
    {
      format: "apexios.collection.v1",
      exportedAt: new Date().toISOString(),
      collection,
      folders: state.folders.filter((folder) => folder.collectionId === collection.id),
      requests: state.requests.filter((request) => request.collectionId === collection.id),
    },
    null,
    2,
  );
}

export function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
