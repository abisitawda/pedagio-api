import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  apiBaseUrl: process.env.API_BASE_URL,
  apiOrigin: process.env.API_ORIGIN,
  tarifasPorExecucao: parseInt(process.env.TARIFAS_POR_EXECUCAO || "1000", 10),
  cronSchedule: process.env.CRON_SCHEDULE || "0 */3 * * *",
  freeflowApi: process.env.FREEFLOW_API,
  freeflowEmail: process.env.FREEFLOW_EMAIL,
  freeflowPass: process.env.FREEFLOW_PASS,
  apiKey: process.env.API_KEY,
  apiKeyTarifas: process.env.API_KEY_TARIFAS,
  apiKeyProprietarios: process.env.API_KEY_PROPRIETARIOS,
  apiKeyExecucoes: process.env.API_KEY_EXECUCOES,
  apiKeyDebitos: process.env.API_KEY_DEBITOS,
  apiKeyAdmin: process.env.API_KEY_ADMIN,
};
