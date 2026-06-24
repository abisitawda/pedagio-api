export interface MailTmDomain {
  domain: string;
}

export interface MailTmAccount {
  address: string;
  password: string;
  token: string;
}

export interface MailTmMessage {
  id: string;
  text?: string;
  html?: string[] | string;
}

export interface CadastroData {
  nome: string;
  cpfCnpj: string;
  cep: string;
  endereco: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  telefone: string;
  dataNascimento: string;
}

export interface PassagemExterna {
  id?: string;
  placa?: string;
  dataPassagem?: string;
  valorTotal?: number;
  concessionaria?: string | Record<string, unknown>;
  pracaPedagio?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PassagensResponse {
  passagens: PassagemExterna[];
  total?: number;
  page?: number;
  limit?: number;
}
