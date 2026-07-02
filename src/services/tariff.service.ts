import axios, { AxiosError } from "axios";
import { prisma } from "../database";
import { config } from "../config";
import { consultarProprietariosDasPlacas } from "./proprietario.service";
import type { MailTmMessage, PassagemExterna, PassagensResponse } from "../types";

const MAIL_API = "https://api.mail.tm";
const API_URL = config.apiBaseUrl;
const ORIGIN = config.apiOrigin;

function gerarCpf(): string {
  const n = () => Math.floor(Math.random() * 9);
  const n1 = n(), n2 = n(), n3 = n(), n4 = n(), n5 = n(), n6 = n(), n7 = n(), n8 = n(), n9 = n();
  const d1 = n1 * 10 + n2 * 9 + n3 * 8 + n4 * 7 + n5 * 6 + n6 * 5 + n7 * 4 + n8 * 3 + n9 * 2;
  const r1 = d1 % 11;
  const dv1 = r1 < 2 ? 0 : 11 - r1;
  const d2 = n1 * 11 + n2 * 10 + n3 * 9 + n4 * 8 + n5 * 7 + n6 * 6 + n7 * 5 + n8 * 4 + n9 * 3 + dv1 * 2;
  const r2 = d2 % 11;
  const dv2 = r2 < 2 ? 0 : 11 - r2;
  return `${n1}${n2}${n3}${n4}${n5}${n6}${n7}${n8}${n9}${dv1}${dv2}`;
}

function gerarCep(): string {
  return String(Math.floor(Math.random() * 90000000 + 10000000));
}

function gerarTelefone(): string {
  return `119${Math.floor(Math.random() * 90000000 + 10000000)}`;
}

function gerarDataNascimento(): string {
  const ano = Math.floor(Math.random() * 30 + 1960);
  const mes = String(Math.floor(Math.random() * 12 + 1)).padStart(2, "0");
  const dia = String(Math.floor(Math.random() * 28 + 1)).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

async function criarEmail(): Promise<{ email: string; mailToken: string; senha: string }> {
  const domainsRes = await axios.get(`${MAIL_API}/domains`, { timeout: 10000 });
  const domain = domainsRes.data["hydra:member"]?.[0]?.domain;
  if (!domain) throw new Error("Nenhum dominio mail.tm disponivel");

  const ts = `${Date.now()}${Math.random().toString(36).slice(2)}`;
  const email = `t${ts}@${domain}`;
  const senha = `P${Math.random().toString(36).slice(2, 8)}`;

  await axios.post(`${MAIL_API}/accounts`, { address: email, password: senha }, { timeout: 10000 });

  const tokenRes = await axios.post(`${MAIL_API}/token`, { address: email, password: senha }, { timeout: 10000 });
  const mailToken = tokenRes.data.token;

  return { email, mailToken, senha };
}

async function aguardarOtp(mailToken: string, timeout = 90): Promise<string> {
  const fim = Date.now() + timeout * 1000;

  while (Date.now() < fim) {
    const msgsRes = await axios.get(`${MAIL_API}/messages`, {
      headers: { Authorization: `Bearer ${mailToken}` },
      timeout: 10000,
    });

    const members: { id: string }[] = msgsRes.data["hydra:member"] ?? [];
    if (members.length > 0) {
      for (const m of members) {
        const msgRes = await axios.get<MailTmMessage>(`${MAIL_API}/messages/${m.id}`, {
          headers: { Authorization: `Bearer ${mailToken}` },
          timeout: 10000,
        });

        const text = msgRes.data.text || "";
        const htmlRaw = msgRes.data.html;
        const html = Array.isArray(htmlRaw) ? htmlRaw.join(" ") : (htmlRaw || "");

        const codigos = [
          ...text.matchAll(/\b(\d{6})\b/g),
          ...html.matchAll(/\b(\d{6})\b/g),
        ];

        if (codigos.length > 0) {
          return codigos[codigos.length - 1][1];
        }
      }
    }

    await new Promise((r) => setTimeout(r, 3000));
  }

  throw new Error("OTP nao encontrado no prazo");
}

function extrairDadosPassagem(p: PassagemExterna) {
  const conc = p.concessionaria;
  const nomeConcessionaria = conc && typeof conc === "object"
    ? String((conc as Record<string, unknown>).nome || "")
    : String(conc || "");

  const praca = p.pracaPedagio as Record<string, unknown> | undefined;
  const pracaNome = praca ? String(praca.nome || "") : "";
  const pracaCidade = praca ? String(praca.cidade || "") : "";
  const pracaUf = praca ? String(praca.uf || "") : "";

  return {
    placa: (p.placa || "").toString(),
    origem: pracaNome,
    destino: `${pracaCidade}${pracaCidade && pracaUf ? "/" : ""}${pracaUf}`,
    valor: typeof p.valorTotal === "number" ? p.valorTotal : parseFloat(String(p.valorTotal || 0)),
    concessionaria: nomeConcessionaria,
    dataPassagem: p.dataPassagem ? new Date(p.dataPassagem) : new Date(),
    externalId: (p.id || "").toString() || null,
    rawJson: JSON.stringify(p),
  };
}

export async function coletarTarifas(): Promise<{ total: number; erros: string[] }> {
  const erros: string[] = [];

  const execucao = await prisma.execucao.create({
    data: { status: "running" },
  });

  try {
    console.log("Criando email temporario...");
    const { email, mailToken, senha: emailSenha } = await criarEmail();
    await prisma.execucao.update({
      where: { id: execucao.id },
      data: { emailUsado: email },
    });
    console.log(`Email: ${email}`);

    const senha = "Teste@123";
    const nome = "Teste";
    const cadastroData = {
      email,
      senha,
      nome,
      cpfCnpj: gerarCpf(),
      cep: gerarCep(),
      endereco: "Rua Teste",
      numero: String(Math.floor(Math.random() * 9000 + 100)),
      bairro: "Centro",
      cidade: "Sao Paulo",
      estado: "SP",
      telefone: gerarTelefone(),
      dataNascimento: gerarDataNascimento(),
      aceitouTermos: true,
    };

    console.log("Cadastrando no pedagio eletronico...");
    console.log("Dados:", JSON.stringify(cadastroData).slice(0, 300));
    let cadRes;
    try {
      cadRes = await axios.post(
        `${API_URL}/auth/cadastrar`,
        cadastroData,
        { headers: { Origin: ORIGIN, "Content-Type": "application/json" }, timeout: 15000 }
      );
    } catch (err: any) {
      const detail = err.response ? JSON.stringify(err.response.data) : err.message;
      throw new Error(`Falha no cadastro (HTTP ${err.response?.status}): ${detail}`);
    }

    if (!cadRes.data?.success) {
      throw new Error(`Falha no cadastro: ${JSON.stringify(cadRes.data)}`);
    }
    console.log("Cadastro OK");

    console.log("Aguardando OTP...");
    const otp = await aguardarOtp(mailToken, 90);
    console.log(`OTP recebido: ${otp}`);

    console.log("Ativando conta...");
    const actRes = await axios.post(
      `${API_URL}/auth/ativar-conta`,
      { email, codigoOtp: otp },
      { headers: { Origin: ORIGIN, "Content-Type": "application/json" }, timeout: 20000 }
    );

    const jwt = actRes.data?.access_token;
    if (!jwt) {
      throw new Error(`Falha na ativacao: ${JSON.stringify(actRes.data)}`);
    }
    console.log("JWT obtido");

    const api = axios.create({
      baseURL: API_URL,
      headers: {
        Authorization: `Bearer ${jwt}`,
        Origin: ORIGIN,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    let pagina = 1;
    let total = 0;
    let falhas = 0;
    const placasColetadas = new Set<string>();

    while (total < config.tarifasPorExecucao && falhas < 3) {
      const restante = config.tarifasPorExecucao - total;
      let limit: number;
      if (pagina < 7) limit = Math.min(1000, restante);
      else if (pagina < 50) limit = Math.min(500, restante);
      else limit = Math.min(100, restante);

      let tentativas = 0;
      let paginaOk = false;

      while (tentativas < 3 && !paginaOk) {
        tentativas++;
        try {
          const res = await api.get<PassagensResponse>("/passagens", {
            params: { page: pagina, limit },
          });

          const passagens = res.data?.passagens ?? [];
          if (passagens.length === 0) {
            paginaOk = true;
            break;
          }

          try {
            const dadosBatch = passagens.map((p) => ({
              ...extrairDadosPassagem(p),
              execucaoId: execucao.id,
            }));

            await prisma.tarifa.createMany({ data: dadosBatch });

            for (const p of passagens) {
              placasColetadas.add(
                (p.placa || "").toString().toUpperCase().trim()
              );
            }

            total += passagens.length;
          } catch (err) {
            erros.push(`Erro salvar lote: ${err}`);
          }

          pagina++;
          falhas = 0;
          paginaOk = true;
          await new Promise((r) => setTimeout(r, 800));
        } catch (err) {
          if (err instanceof AxiosError && err.response?.status === 401) {
            throw new Error(`Token JWT expirou na pagina ${pagina} — abortando`);
          }

          if (tentativas < 3) {
            const espera = Math.pow(2, tentativas) * 1000;
            console.log(`Erro pagina ${pagina}, tentativa ${tentativas}/3 — esperando ${espera}ms`);
            await new Promise((r) => setTimeout(r, espera));
          } else {
            falhas++;
            erros.push(`Erro pagina ${pagina} apos 3 tentativas: ${err}`);
            pagina++;
          }
        }
      }
    }

    if (placasColetadas.size > 0) {
      console.log(`Consultando proprietarios de ${placasColetadas.size} placas...`);
      const propResult = await consultarProprietariosDasPlacas([...placasColetadas]);
      if (propResult.erros.length > 0) {
        erros.push(`Proprietarios: ${propResult.erros.join("; ")}`);
      }

    }

    await prisma.execucao.update({
      where: { id: execucao.id },
      data: {
        status: total > 0 ? "completed" : "no_data",
        concluidaEm: new Date(),
        tarifasColetadas: total,
        erro: erros.length > 0 ? erros.join("; ").slice(0, 500) : null,
      },
    });

    console.log(`Coleta concluida: ${total} tarifas, ${erros.length} erros`);
    return { total, erros };
  } catch (err) {
    await prisma.execucao.update({
      where: { id: execucao.id },
      data: {
        status: "failed",
        concluidaEm: new Date(),
        erro: String(err).slice(0, 500),
      },
    });
    throw err;
  }
}
