import axios from "axios";
import { prisma } from "../database";
import { config } from "../config";

const FREEFLOW_API = config.freeflowApi;

let tokenCache: { token: string; expiraEm: number } | null = null;

async function loginFreeflow(): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiraEm) {
    return tokenCache.token;
  }

  const res = await axios.post(
    `${FREEFLOW_API}/auth/v2/login`,
    {
      email: config.freeflowEmail,
      password: config.freeflowPass,
      type: "email",
    },
    { timeout: 15000 }
  );

  const token = res.data?.accessToken;
  if (!token) throw new Error(`Falha login Freeflow: ${JSON.stringify(res.data)}`);

  tokenCache = { token, expiraEm: Date.now() + 60 * 60 * 1000 };
  return token;
}

interface CobrancaExterna {
  licensePlate: string;
  rateAmount: number;
  status: string;
  plazaDescription?: string;
  [key: string]: unknown;
}

interface CobrancasResponse {
  data: CobrancaExterna[];
  info?: {
    page: number;
    pages: number;
    pageSize: number;
    count: number;
  };
}

async function consultarCobrancas(placa: string, token: string) {
  return axios.get<CobrancasResponse>(
    `${FREEFLOW_API}/charge/admin/vehicle-charges`,
    {
      params: { licensePlate: placa },
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    }
  );
}

export async function consultarDebito(placa: string): Promise<{
  placa: string;
  totalCobrancas: number;
  totalValor: number;
  cobrancasAbertas: number;
  valorAberto: number;
  rawJson: string;
}> {
  try {
    const token = await loginFreeflow();

    let res;
    try {
      res = await consultarCobrancas(placa, token);
    } catch (err: any) {
      if (err.response?.status === 401) {
        tokenCache = null;
        const newToken = await loginFreeflow();
        res = await consultarCobrancas(placa, newToken);
      } else {
        throw err;
      }
    }

    const cobrancas = res.data?.data ?? [];
    const totalCobrancas = cobrancas.length;
    const abertas = cobrancas.filter((c) => c.status === "open");

    const totalValor = cobrancas.reduce((acc, c) => acc + (c.rateAmount || 0), 0) / 100;
    const valorAberto = abertas.reduce((acc, c) => acc + (c.rateAmount || 0), 0) / 100;

    const resultado = {
      placa: placa.toUpperCase().trim(),
      totalCobrancas,
      totalValor,
      cobrancasAbertas: abertas.length,
      valorAberto,
      rawJson: JSON.stringify(res.data),
    };

    await prisma.debito.upsert({
      where: { placa: resultado.placa },
      update: {
        totalCobrancas: resultado.totalCobrancas,
        totalValor: resultado.totalValor,
        cobrancasAbertas: resultado.cobrancasAbertas,
        valorAberto: resultado.valorAberto,
        ultimaConsulta: new Date(),
        rawJson: resultado.rawJson,
      },
      create: resultado,
    });

    return resultado;
  } catch (err) {
    console.error(`Erro consultar debito placa ${placa} no Freeflow:`, err);
    return {
      placa: placa.toUpperCase().trim(),
      totalCobrancas: 0,
      totalValor: 0,
      cobrancasAbertas: 0,
      valorAberto: 0,
      rawJson: JSON.stringify({ error: String(err) }),
    };
  }
}

export async function consultarDebitosDasPlacas(placas: string[]): Promise<{ total: number; erros: string[] }> {
  const erros: string[] = [];
  let total = 0;
  const unicas = [...new Set(placas.map((p) => p.toUpperCase().trim()).filter(Boolean))];

  console.log(`Consultando debitos de ${unicas.length} placas no Freeflow...`);

  for (let i = 0; i < unicas.length; i++) {
    const placa = unicas[i];

    if (i > 0 && i % 100 === 0) {
      console.log(`  Progresso: ${i}/${unicas.length} placas (${total} com debito)`);
    }

    try {
      const debito = await consultarDebito(placa);

      if (debito.totalCobrancas > 0) {
        total++;
      }
    } catch (err) {
      erros.push(`Erro na placa ${placa}: ${err}`);
    }

    if (i < unicas.length - 1) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  console.log(`Debitos consultados: ${total}/${unicas.length}`);
  return { total, erros };
}
