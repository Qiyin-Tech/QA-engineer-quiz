import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/api-exception.filter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  app.enableCors({ origin: "http://localhost:5173" });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Mango Lantern QA Lab API")
    .setDescription("生产任务领取、制作与审核接口")
    .setVersion("1.0")
    .addApiKey(
      {
        type: "apiKey",
        name: "X-Test-User-Id",
        in: "header",
        description: "producer-lin / producer-chen / reviewer-zhou",
      },
      "test-user",
    )
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("docs", app, document);

  await app.listen(process.env.PORT ?? 3000);
  console.log("Backend ready at http://localhost:3000");
  console.log("Swagger ready at http://localhost:3000/docs");
}

void bootstrap();
