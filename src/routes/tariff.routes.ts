import { Router, Request, Response } from "express";
import { prisma } from "../database";
import { coletarTarifas } from "../services/tariff.service";
import { consultarDebito, consultarDebitosDasPlacas } from "../services/debito.service";

const router = Router();

router.get("/tarifas", async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const placa = req.query.placa as string | undefined;
  const execucaoId = parseInt(req.query.execucaoId as string) || undefined;

  const where: Record<string, unknown> = {};
  if (placa) where.placa = placa;
  if (execucaoId && !isNaN(execucaoId)) where.execucaoId = execucaoId;

  const [tarifas, total] = await Promise.all([
    prisma.tarifa.findMany({
      where,
      skip,
      take: limit,
      orderBy: { dataColeta: "desc" },
    }),
    prisma.tarifa.count({ where }),
  ]);

  res.json({
    data: tarifas,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

router.get("/tarifas/:id", async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "ID invalido" });
    return;
  }

  const tarifa = await prisma.tarifa.findUnique({
    where: { id },
  });

  if (!tarifa) {
    res.status(404).json({ error: "Tarifa nao encontrada" });
    return;
  }

  res.json(tarifa);
});

router.get("/tarifas/placa/:placa", async (req: Request, res: Response) => {
  const placa = req.params.placa as string;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;

  const [tarifas, total] = await Promise.all([
    prisma.tarifa.findMany({
      where: { placa },
      skip,
      take: limit,
      orderBy: { dataColeta: "desc" },
    }),
    prisma.tarifa.count({ where: { placa } }),
  ]);

  res.json({
    data: tarifas,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

router.get("/execucoes", async (_req: Request, res: Response) => {
  const execucoes = await prisma.execucao.findMany({
    orderBy: { iniciadaEm: "desc" },
    take: 20,
    include: { _count: { select: { tarifas: true } } },
  });

  res.json(execucoes);
});

router.get("/execucoes/:id", async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "ID invalido" });
    return;
  }

  const execucao = await prisma.execucao.findUnique({
    where: { id },
    include: { _count: { select: { tarifas: true } } },
  });

  if (!execucao) {
    res.status(404).json({ error: "Execucao nao encontrada" });
    return;
  }

  res.json(execucao);
});

router.post("/coletar", async (_req: Request, res: Response) => {
  try {
    const result = await coletarTarifas();
    res.json({ message: "Coleta manual iniciada", ...result });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/proprietarios", async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const busca = req.query.busca as string | undefined;

  const where: Record<string, unknown> = {};
  if (busca) {
    where.OR = [
      { placa: { contains: busca } },
      { nome: { contains: busca } },
      { email: { contains: busca } },
    ];
  }

  const [proprietarios, total] = await Promise.all([
    prisma.proprietario.findMany({
      where,
      skip,
      take: limit,
      orderBy: { consultadoEm: "desc" },
    }),
    prisma.proprietario.count({ where }),
  ]);

  res.json({
    data: proprietarios,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get("/proprietarios/:placa", async (req: Request, res: Response) => {
  const placa = (req.params.placa as string).toUpperCase().trim();

  const proprietario = await prisma.proprietario.findUnique({
    where: { placa },
  });

  if (!proprietario) {
    res.status(404).json({ error: "Proprietario nao encontrado para esta placa" });
    return;
  }

  res.json(proprietario);
});

router.get("/debitos", async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const busca = req.query.busca as string | undefined;

  const where: Record<string, unknown> = {};
  if (busca) {
    where.OR = [
      { placa: { contains: busca } },
    ];
  }

  const [debitos, total] = await Promise.all([
    prisma.debito.findMany({
      where,
      skip,
      take: limit,
      orderBy: { ultimaConsulta: "desc" },
    }),
    prisma.debito.count({ where }),
  ]);

  res.json({
    data: debitos,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get("/debitos/:placa", async (req: Request, res: Response) => {
  const placa = (req.params.placa as string).toUpperCase().trim();

  let debito = await prisma.debito.findUnique({
    where: { placa },
  });

  if (!debito) {
    debito = await prisma.debito.create({
      data: await consultarDebito(placa),
    });
  }

  res.json(debito);
});

router.post("/debitos/consultar/:execucaoId", async (req: Request, res: Response) => {
  try {
    const execucaoId = parseInt(req.params.execucaoId as string, 10);

    if (isNaN(execucaoId)) {
      res.status(400).json({ error: "execucaoId invalido" });
      return;
    }

    const execucao = await prisma.execucao.findUnique({
      where: { id: execucaoId },
    });

    if (!execucao) {
      res.status(404).json({ error: "Execucao nao encontrada" });
      return;
    }

    const tarifas = await prisma.tarifa.findMany({
      where: { execucaoId },
      select: { placa: true },
      distinct: ["placa"],
    });

    const placas = tarifas.map((t) => t.placa);
    const result = await consultarDebitosDasPlacas(placas);

    res.json({
      message: "Consulta de debitos concluida",
      execucaoId,
      ...result,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/debitos/consultar/:placa", async (req: Request, res: Response) => {
  try {
    const placa = (req.params.placa as string).toUpperCase().trim();
    const debito = await consultarDebito(placa);
    res.json(debito);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
