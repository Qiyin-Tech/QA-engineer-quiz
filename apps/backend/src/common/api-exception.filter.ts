import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Response } from "express";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const detail =
      exception instanceof HttpException ? exception.getResponse() : null;

    let code = status === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR";
    let message = "服务器内部错误";

    if (typeof detail === "string") {
      message = detail;
    } else if (detail && typeof detail === "object") {
      const value = detail as { code?: string; message?: string | string[] };
      code = value.code ?? code;
      message = Array.isArray(value.message)
        ? value.message.join("; ")
        : (value.message ?? message);
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    response.status(status).json({ error: { code, message } });
  }
}
