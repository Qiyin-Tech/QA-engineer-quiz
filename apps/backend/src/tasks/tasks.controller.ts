import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiHeader,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from "@nestjs/swagger";
import { PrismaService } from "../prisma/prisma.service";
import { DraftTaskDto } from "./dto/draft-task.dto";
import { ListTasksDto } from "./dto/list-tasks.dto";
import { ReviewTaskDto } from "./dto/review-task.dto";
import { SubmitTaskDto } from "./dto/submit-task.dto";
import { findTestUser, type TestUser } from "./task.constants";
import { TasksService } from "./tasks.service";

@ApiTags("tasks")
@Controller()
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly prisma: PrismaService,
  ) {}

  @Get("tasks")
  @ApiOperation({ summary: "查询生产任务" })
  async list(
    @Query() query: ListTasksDto,
    @Headers("x-test-user-id") actorId?: string,
  ) {
    const actor = this.actor(actorId);
    return this.tasks.list({
      ...query,
      actorId: actor.id,
    });
  }

  @Get("tasks/:id")
  @ApiOperation({ summary: "读取任务详情" })
  async get(
    @Param("id") id: string,
    @Headers("x-test-user-id") actorId?: string,
  ) {
    this.actor(actorId);
    return this.tasks.get(id);
  }

  @Post("tasks/:id/claim")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "领取任务" })
  @ApiSecurity("test-user")
  @ApiHeader({ name: "X-Test-User-Id", required: true })
  async claim(
    @Param("id") id: string,
    @Headers("x-test-user-id") actorId?: string,
  ) {
    return this.tasks.claim(id, this.actor(actorId));
  }

  @Patch("tasks/:id/draft")
  @ApiOperation({ summary: "保存制作草稿" })
  @ApiSecurity("test-user")
  async saveDraft(
    @Param("id") id: string,
    @Headers("x-test-user-id") actorId: string | undefined,
    @Body() body: DraftTaskDto,
  ) {
    return this.tasks.saveDraft(id, this.actor(actorId), body);
  }

  @Post("tasks/:id/submit")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "提交审核" })
  @ApiSecurity("test-user")
  async submit(
    @Param("id") id: string,
    @Headers("x-test-user-id") actorId: string | undefined,
    @Body() body: SubmitTaskDto,
  ) {
    return this.tasks.submit(id, this.actor(actorId), body);
  }

  @Post("tasks/:id/review")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "审核任务" })
  @ApiSecurity("test-user")
  async review(
    @Param("id") id: string,
    @Headers("x-test-user-id") actorId: string | undefined,
    @Body() body: ReviewTaskDto,
  ) {
    return this.tasks.review(id, this.actor(actorId), body);
  }

  @Post("test/reset")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "恢复固定测试数据" })
  async reset() {
    const { default: seedTasks } = await import("./seed-tasks");
    await this.prisma.productionTask.deleteMany();
    await this.prisma.productionTask.createMany({ data: seedTasks });
    return { data: { reset: true, count: seedTasks.length } };
  }

  private actor(id: string | undefined): TestUser {
    const actor = findTestUser(id);
    if (!actor) {
      throw new UnauthorizedException({
        code: "INVALID_TEST_USER",
        message: "缺少有效的 X-Test-User-Id",
      });
    }
    return actor;
  }
}
