import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma, ProductionTask } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { TASK_STATUSES, type TaskStatus, type TestUser } from "./task.constants";

function apiError(
  ExceptionType:
    | typeof BadRequestException
    | typeof ConflictException
    | typeof ForbiddenException
    | typeof NotFoundException,
  code: string,
  message: string,
) {
  return new ExceptionType({ code, message });
}

function present(task: ProductionTask) {
  const { reworkRound: _reworkRound, ...publicTask } = task;
  return {
    ...publicTask,
    dueDate: task.dueDate.toISOString().slice(0, 10),
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: {
    query?: string;
    status?: string;
    page: number;
    pageSize: number;
    myOnly: boolean;
    actorId?: string;
  }) {
    const where: Prisma.ProductionTaskWhereInput = {};
    if (input.query?.trim()) {
      const query = input.query.trim();
      where.OR = [
        { taskNo: { contains: query } },
        { songName: { contains: query } },
      ];
    }
    if (input.status) where.status = input.status;
    if (input.myOnly && input.actorId) where.assigneeId = input.actorId;

    const [tasks, total, groups] = await Promise.all([
      this.prisma.productionTask.findMany({
        where,
        orderBy: [{ priority: "asc" }, { dueDate: "asc" }, { taskNo: "asc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize,
      }),
      this.prisma.productionTask.count(),
      this.prisma.productionTask.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const summary = Object.fromEntries(
      TASK_STATUSES.map((status) => [status, 0]),
    ) as Record<TaskStatus, number>;
    for (const group of groups) {
      if (TASK_STATUSES.includes(group.status as TaskStatus)) {
        summary[group.status as TaskStatus] = group._count._all;
      }
    }

    return {
      data: tasks.map(present),
      meta: {
        page: input.page,
        pageSize: input.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
        summary,
      },
    };
  }

  async get(id: string) {
    const task = await this.prisma.productionTask.findUnique({ where: { id } });
    if (!task) {
      throw apiError(NotFoundException, "TASK_NOT_FOUND", "任务不存在");
    }
    return { data: present(task) };
  }

  async claim(id: string, actor: TestUser) {
    const task = await this.requireTask(id);
    if (actor.role !== "PRODUCER") {
      throw apiError(
        ForbiddenException,
        "PRODUCER_REQUIRED",
        "只有制作人可以领取任务",
      );
    }
    if (task.status !== "PENDING") {
      throw apiError(
        ConflictException,
        "TASK_NOT_CLAIMABLE",
        "当前状态不可领取",
      );
    }
    const updated = await this.prisma.productionTask.update({
      where: { id },
      data: {
        status: "IN_PROGRESS",
        assigneeId: actor.id,
        assigneeName: actor.name,
      },
    });
    return { data: present(updated) };
  }

  async saveDraft(
    id: string,
    actor: TestUser,
    input: { lyrics: string; audioUrl: string },
  ) {
    const task = await this.requireTask(id);
    if (actor.role !== "PRODUCER") {
      throw apiError(
        ForbiddenException,
        "PRODUCER_REQUIRED",
        "只有制作人可以编辑任务",
      );
    }
    if (task.status !== "IN_PROGRESS" && task.status !== "REJECTED") {
      throw apiError(
        ConflictException,
        "TASK_NOT_EDITABLE",
        "当前状态不可编辑",
      );
    }
    if (task.status === "IN_PROGRESS" && task.assigneeId !== actor.id) {
      throw apiError(
        ForbiddenException,
        "TASK_OWNER_REQUIRED",
        "只有任务负责人可以编辑草稿",
      );
    }
    const updated = await this.prisma.productionTask.update({
      where: { id },
      data: {
        lyrics: input.lyrics,
        audioUrl: input.audioUrl,
      },
    });
    return { data: present(updated) };
  }

  async submit(
    id: string,
    actor: TestUser,
    input: { lyrics: string; audioUrl: string },
  ) {
    const task = await this.requireTask(id);
    if (actor.role !== "PRODUCER" || task.assigneeId !== actor.id) {
      throw apiError(
        ForbiddenException,
        "TASK_OWNER_REQUIRED",
        "只有任务负责人可以提交审核",
      );
    }
    if (task.status !== "IN_PROGRESS" && task.status !== "REJECTED") {
      throw apiError(
        ConflictException,
        "TASK_NOT_SUBMITTABLE",
        "当前状态不可提交",
      );
    }
    if (input.lyrics.trim().length < 20) {
      throw apiError(
        BadRequestException,
        "LYRICS_TOO_SHORT",
        "歌词有效内容至少 20 个字符",
      );
    }
    let audioUrl: URL;
    try {
      audioUrl = new URL(input.audioUrl.trim());
    } catch {
      throw apiError(
        BadRequestException,
        "INVALID_AUDIO_URL",
        "音频地址必须使用 HTTPS",
      );
    }
    if (audioUrl.protocol !== "https:" || !audioUrl.hostname) {
      throw apiError(
        BadRequestException,
        "INVALID_AUDIO_URL",
        "音频地址必须使用 HTTPS",
      );
    }
    const updated = await this.prisma.productionTask.update({
      where: { id },
      data: {
        status: "IN_REVIEW",
        audioUrl: audioUrl.toString(),
        reviewReason: null,
      },
    });
    return { data: present(updated) };
  }

  async review(
    id: string,
    actor: TestUser,
    input: { decision: "APPROVE" | "REJECT"; reason?: string },
  ) {
    const task = await this.requireTask(id);
    if (task.status !== "IN_REVIEW") {
      throw apiError(
        ConflictException,
        "TASK_NOT_REVIEWABLE",
        "只有待审核任务可以执行审核",
      );
    }
    const ownerCanRequestRework =
      input.decision === "REJECT" &&
      task.assigneeId === actor.id &&
      task.reworkRound > 0;
    if (actor.role !== "REVIEWER" && !ownerCanRequestRework) {
      throw apiError(
        ForbiddenException,
        "REVIEWER_REQUIRED",
        "只有审核员可以审核任务",
      );
    }
    if (
      input.decision === "REJECT" &&
      (input.reason?.trim().length ?? 0) < 8
    ) {
      throw apiError(
        BadRequestException,
        "REASON_TOO_SHORT",
        "驳回原因至少 8 个字符",
      );
    }
    const updated = await this.prisma.productionTask.update({
      where: { id },
      data: {
        status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
        reviewReason:
          input.decision === "REJECT" ? input.reason?.trim() : null,
        reworkRound:
          input.decision === "REJECT" ? { increment: 1 } : undefined,
      },
    });
    return { data: present(updated) };
  }

  private async requireTask(id: string) {
    const task = await this.prisma.productionTask.findUnique({ where: { id } });
    if (!task) {
      throw apiError(NotFoundException, "TASK_NOT_FOUND", "任务不存在");
    }
    return task;
  }

}
