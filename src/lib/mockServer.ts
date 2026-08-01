import { invoke } from "@tauri-apps/api/core";
import type { MockRoute } from "../types";

export type MockRoutePayload = {
  method: string;
  path: string;
  status: number;
  headers: Array<{ key: string; value: string; enabled: boolean }>;
  body: string;
  enabled: boolean;
};

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function toMockRoutePayload(routes: MockRoute[]): MockRoutePayload[] {
  return routes.map((route) => ({
    method: route.method,
    path: route.path,
    status: route.status,
    headers: route.headers.map((header) => ({
      key: header.key,
      value: header.value,
      enabled: header.enabled,
    })),
    body: route.body,
    enabled: route.enabled,
  }));
}

export function isMockServerAvailable(): boolean {
  return isTauriRuntime();
}

export async function startMockServer(port: number, routes: MockRoute[]): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("O servidor mock só funciona no aplicativo desktop (Tauri).");
  }
  return invoke<string>("start_mock_server", {
    port,
    routes: toMockRoutePayload(routes),
  });
}

export async function stopMockServer(): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("O servidor mock só funciona no aplicativo desktop (Tauri).");
  }
  await invoke<void>("stop_mock_server");
}

export async function syncMockRoutes(routes: MockRoute[]): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>("sync_mock_routes", {
    routes: toMockRoutePayload(routes),
  });
}
