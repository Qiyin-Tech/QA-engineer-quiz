export const TASK_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type UserRole = "PRODUCER" | "REVIEWER";

export interface TestUser {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
}

export interface ProductionTask {
  id: string;
  taskNo: string;
  songName: string;
  priority: number;
  status: TaskStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string;
  lyrics: string;
  audioUrl: string;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  summary: Record<TaskStatus, number>;
}

export interface TaskListResponse {
  data: ProductionTask[];
  meta: TaskListMeta;
}

export const TEST_USERS: TestUser[] = [
  { id: "producer-lin", name: "林晓", role: "PRODUCER", roleLabel: "制作人" },
  { id: "producer-chen", name: "陈默", role: "PRODUCER", roleLabel: "制作人" },
  { id: "reviewer-zhou", name: "周岚", role: "REVIEWER", roleLabel: "审核员" },
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: "待领取",
  IN_PROGRESS: "制作中",
  IN_REVIEW: "待审核",
  APPROVED: "已通过",
  REJECTED: "已驳回",
};
