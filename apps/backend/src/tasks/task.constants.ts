export const TASK_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TestUserRole = "PRODUCER" | "REVIEWER";

export interface TestUser {
  id: string;
  name: string;
  role: TestUserRole;
}

export const TEST_USERS: TestUser[] = [
  { id: "producer-lin", name: "林晓", role: "PRODUCER" },
  { id: "producer-chen", name: "陈默", role: "PRODUCER" },
  { id: "reviewer-zhou", name: "周岚", role: "REVIEWER" },
];

export function findTestUser(id: string | undefined): TestUser | undefined {
  return TEST_USERS.find((user) => user.id === id);
}
