import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { config } from "./config";
import { connectDatabase } from "./database";
import { iniciarScheduler } from "./services/scheduler";
import { apiKeyAuth } from "./middleware/auth";
import tariffRoutes from "./routes/tariff.routes";
import { swaggerSpec } from "./swagger";

async function main() {
  await connectDatabase();

  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use("/api", apiKeyAuth, tariffRoutes);

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.listen(config.port, () => {
    console.log(`API rodando em http://localhost:${config.port}`);
    console.log(`Health check: http://localhost:${config.port}/health`);
  });

  iniciarScheduler();
}

main().catch((err) => {
  console.error("Erro fatal:", err);
  process.exit(1);
});
