import type {
  ProductionTask,
  TaskListResponse,
  TaskStatus,
  TestUser,
} from "./types";

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

async function request<T>(
  path: string,
  actor?: TestUser,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (actor) headers.set("X-Test-User-Id", actor.id);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers });
  const body = (await response.json()) as T & ApiErrorBody;
  if (!response.ok) {
    throw new Error(body.error?.message ?? `请求失败 (${response.status})`);
  }
  return body;
}

export function listTasks(input: {
  actor: TestUser;
  query: string;
  status: TaskStatus | "";
  page: number;
  pageSize: number;
  myOnly: boolean;
}) {
  const params = new URLSearchParams({
    page: String(input.page),
    pageSize: String(input.pageSize),
    myOnly: String(input.myOnly),
  });
  if (input.query) params.set("query", input.query);
  if (input.status) params.set("status", input.status);
  return request<TaskListResponse>(`/api/tasks?${params}`, input.actor);
}

export function getTask(id: string, actor: TestUser) {
  return request<{ data: ProductionTask }>(`/api/tasks/${id}`, actor);
}

export function claimTask(id: string, actor: TestUser) {
  return request<{ data: ProductionTask }>(`/api/tasks/${id}/claim`, actor, {
    method: "POST",
  });
}

export function saveDraft(
  id: string,
  actor: TestUser,
  body: { lyrics: string; audioUrl: string },
) {
  return request<{ data: ProductionTask }>(
    `/api/tasks/${id}/draft`,
    actor,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export function submitTask(
  id: string,
  actor: TestUser,
  body: { lyrics: string; audioUrl: string },
) {
  return request<{ data: ProductionTask }>(
    `/api/tasks/${id}/submit`,
    actor,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function reviewTask(
  id: string,
  actor: TestUser,
  body: { decision: "APPROVE" | "REJECT"; reason?: string },
) {
  return request<{ data: ProductionTask }>(
    `/api/tasks/${id}/review`,
    actor,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function resetTasks() {
  return request<{ data: { reset: boolean; count: number } }>(
    "/api/test/reset",
    undefined,
    { method: "POST" },
  );
}
