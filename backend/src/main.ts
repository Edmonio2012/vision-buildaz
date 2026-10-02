import "dotenv/config";

import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";

import { AppModule } from "./app.module";
import { AppConfigService } from "./config/app-config.service";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const config = app.get(AppConfigService);

  app.set("trust proxy", 1);
  // The website and API deploy on different origins. Public image redirects
  // must be embeddable by the website, so avoid Helmet's same-origin CORP
  // default while retaining its other security headers.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // Asset uploads are sent as data URLs. A 5 MB image expands to roughly
  // 6.7 MB in JSON, so the default Express 100 KB parser limit is too small.
  app.useBodyParser("json", { limit: "8mb" });
  app.useBodyParser("urlencoded", { extended: true, limit: "8mb" });
  app.enableCors({
    credentials: true,
    methods: ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"],
    origin: (origin, callback) => {
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("This origin is not allowed by the API CORS policy."));
    }
  });
  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true
    })
  );

  await app.listen(config.port, "0.0.0.0");
  Logger.log(`Vision Buildaz API listening on port ${config.port}`, "Bootstrap");
}

void bootstrap();
