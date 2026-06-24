import cron from "node-cron";
import { config } from "../config";
import { coletarTarifas } from "./tariff.service";

let job: cron.ScheduledTask | null = null;

export function iniciarScheduler() {
  console.log(`Scheduler iniciado com cron: "${config.cronSchedule}"`);

  job = cron.schedule(config.cronSchedule, async () => {
    console.log(`[${new Date().toISOString()}] Iniciando coleta agendada...`);
    try {
      const result = await coletarTarifas();
      console.log(`Coleta agendada concluida: ${result.total} tarifas`);
    } catch (err) {
      console.error("Erro na coleta agendada:", err);
    }
  });

  job.start();
}

export function pararScheduler() {
  if (job) {
    job.stop();
    job = null;
  }
}
