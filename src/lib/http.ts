import type { ApiRequest, ApiResponse, KeyValueRow } from "../types";
import { createId } from "./id";
import { resolveVariables } from "./variables";
import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./runtime";

type Fetcher = typeof globalThis.fetch;

export async function getHttpFetcher(): Promise<Fetcher> {
  if (isTauriRuntime()) {
    const tauriHttp = await import("@tauri-apps/plugin-http");
    return tauriHttp.fetch as Fetcher;
  }
  return globalThis.fetch.bind(globalThis);
}

function addEnabledRows(target: Headers, rows: KeyValueRow[], variables: Record<string, string>) {
  for (const row of rows) {
    if (!row.enabled || !row.key.trim()) continue;
    target.set(resolveVariables(row.key, variables).resolved, resolveVariables(row.value, variables).resolved);
  }
}

function createBody(request: ApiRequest, headers: Headers, variables: Record<string, string>): BodyInit | undefined {
  const { body } = request;
  if (["GET", "HEAD"].includes(request.method) || body.type === "none") return undefined;

  if (body.type === "form-data") {
    const form = new FormData();
    for (const row of body.rows) {
      if (row.enabled && row.key.trim()) form.append(resolveVariables(row.key, variables).resolved, resolveVariables(row.value, variables).resolved);
    }
    return form;
  }

  if (body.type === "urlencoded") {
    const form = new URLSearchParams();
    for (const row of body.rows) {
      if (row.enabled && row.key.trim()) form.append(resolveVariables(row.key, variables).resolved, resolveVariables(row.value, variables).resolved);
    }
    if (!headers.has("content-type")) headers.set("content-type", "application/x-www-form-urlencoded");
    return form;
  }

  if (body.type === "json" && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (body.type === "graphql" && !headers.has("content-type")) headers.set("content-type", "application/graphql");
  if (body.type === "text" && !headers.has("content-type")) headers.set("content-type", "text/plain");
  return resolveVariables(body.content, variables).resolved;
}

function applyAuth(request: ApiRequest, url: URL, headers: Headers, variables: Record<string, string>) {
  const auth = request.auth;
  if (auth.type === "bearer" && auth.token) {
    headers.set("authorization", `Bearer ${resolveVariables(auth.token, variables).resolved}`);
  }
  if (auth.type === "basic") {
    const credentials = `${resolveVariables(auth.username ?? "", variables).resolved}:${resolveVariables(auth.password ?? "", variables).resolved}`;
    headers.set("authorization", `Basic ${btoa(unescape(encodeURIComponent(credentials)))}`);
  }
  if (auth.type === "api-key" && auth.key) {
    const key = resolveVariables(auth.key, variables).resolved;
    const value = resolveVariables(auth.value ?? "", variables).resolved;
    if (auth.addTo === "query") url.searchParams.set(key, value);
    else headers.set(key, value);
  }
}

export async function executeRequest(request: ApiRequest, variables: Record<string, string>): Promise<ApiResponse> {
  if (isTauriRuntime()) {
    try {
      return await invoke<ApiResponse>("execute_http_request", { request, variables });
    } catch (error) {
      throw new Error(typeof error === "string" ? error : "Não foi possível executar a requisição nativa.");
    }
  }
  const resolvedUrl = resolveVariables(request.url.trim(), variables).resolved;
  if (!/^https?:\/\//i.test(resolvedUrl)) throw new Error("Informe uma URL válida iniciando com http:// ou https://");

  const url = new URL(resolvedUrl);
  for (const row of request.params) {
    if (row.enabled && row.key.trim()) {
      url.searchParams.set(resolveVariables(row.key, variables).resolved, resolveVariables(row.value, variables).resolved);
    }
  }

  const headers = new Headers();
  addEnabledRows(headers, request.headers, variables);
  applyAuth(request, url, headers, variables);
  const body = createBody(request, headers, variables);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), request.timeout || 30000);
  const started = performance.now();

  try {
    const fetcher = await getHttpFetcher();
    const response = await fetcher(url.toString(), {
      method: request.method,
      headers,
      body,
      redirect: request.followRedirects ? "follow" : "manual",
      signal: controller.signal,
    });
    const text = request.method === "HEAD" ? "" : await response.text();
    const elapsed = Math.max(1, Math.round(performance.now() - started));
    const responseHeaders: KeyValueRow[] = [];
    response.headers.forEach((value, key) => responseHeaders.push({ id: createId("hdr"), key, value, enabled: true }));
    return {
      requestId: request.id,
      status: response.status,
      statusText: response.statusText,
      time: elapsed,
      size: new Blob([text]).size,
      headers: responseHeaders,
      body: text,
      contentType: response.headers.get("content-type") ?? "text/plain",
      receivedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error(`A requisição excedeu o limite de ${request.timeout} ms`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
