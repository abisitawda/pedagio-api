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

async function consultarPlaca(placa: string, token: string) {
  return axios.get(
    `${FREEFLOW_API}/charge/admin/vehicle-charges/users-by-plate`,
    {
      params: { licensePlate: placa },
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    }
  );
}

export async function consultarProprietario(placa: string): Promise<{
  nome: string | null;
  email: string | null;
  telefone: string | null;
  documento: string | null;
}> {
  try {
    const token = await loginFreeflow();

    let res;
    try {
      res = await consultarPlaca(placa, token);
    } catch (err: any) {
      if (err.response?.status === 401) {
        tokenCache = null;
        const newToken = await loginFreeflow();
        res = await consultarPlaca(placa, newToken);
      } else {
        throw err;
      }
    }

    const data = res.data;
    const users = Array.isArray(data) ? data : (data?.users ?? data?.data ?? []);

    if (users.length === 0) {
      return { nome: null, email: null, telefone: null, documento: null };
    }

    const user = users[0];

    const nome = [user.firstname, user.lastname, user.name, user.nome]
      .filter(Boolean)
      .join(" ")
      .trim();

    return {
      nome: nome || null,
      email: String(user.email || "").trim() || null,
      telefone: String(user.phone || user.telefone || user.celular || "").trim() || null,
      documento: String(user.document || user.cpf || user.cnpj || user.documento || "").trim() || null,
    };
  } catch (err) {
    console.error(`Erro consultar placa ${placa} no Freeflow:`, err);
    return { nome: null, email: null, telefone: null, documento: null };
  }
}

export async function consultarProprietariosDasPlacas(placas: string[]): Promise<{ total: number; erros: string[] }> {
  const erros: string[] = [];
  let total = 0;
  const unicas = [...new Set(placas.map((p) => p.toUpperCase().trim()).filter(Boolean))];

  console.log(`Consultando ${unicas.length} placas no Freeflow...`);

  for (let i = 0; i < unicas.length; i++) {
    const placa = unicas[i];

    if (i > 0 && i % 100 === 0) {
      console.log(`  Progresso: ${i}/${unicas.length} placas (${total} encontradas)`);
    }

    try {
      const dados = await consultarProprietario(placa);

      if (dados.nome || dados.email) {
        await prisma.proprietario.upsert({
          where: { placa },
          update: {
            nome: dados.nome,
            email: dados.email,
            telefone: dados.telefone,
            documento: dados.documento,
            consultadoEm: new Date(),
          },
          create: {
            placa,
            nome: dados.nome,
            email: dados.email,
            telefone: dados.telefone,
            documento: dados.documento,
          },
        });
        total++;
      }
    } catch (err) {
      erros.push(`Erro na placa ${placa}: ${err}`);
    }

    if (i < unicas.length - 1) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  console.log(`Proprietarios consultados: ${total}/${unicas.length}`);
  return { total, erros };
}
