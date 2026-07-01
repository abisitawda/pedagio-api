import cron from "node-cron";
import { prisma } from "../database";
import { config } from "../config";
import { coletarTarifas } from "./tariff.service";

let job: cron.ScheduledTask | null = null;

async function resolverExecucoesTravadas() {
  const travadas = await prisma.execucao.findMany({
    where: { status: "running" },
  });
  for (const e of travadas) {
    await prisma.execucao.update({
      where: { id: e.id },
      data: {
        status: "failed",
        erro: "Travada — resolvida automaticamente na inicialização",
        concluidaEm: new Date(),
      },
    });
    console.log(`Execução #${e.id} travada → failed`);
  }
}

export async function iniciarScheduler() {
  await resolverExecucoesTravadas();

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
