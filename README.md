# Pedagio API

API que consulta tarifas de pedágio a cada 3 horas, armazena no SQLite e consulta dados do proprietário de cada placa.

## Sumário

- [Setup](#setup)
- [Configuração (.env)](#configuração-env)
- [Autenticação (API Keys)](#autenticação-api-keys)
- [Fluxo automático](#fluxo-automático)
- [Endpoints](#endpoints)
  - [Health Check](#health-check)
  - [Listar Tarifas](#listar-tarifas)
  - [Buscar Tarifa por ID](#buscar-tarifa-por-id)
  - [Buscar Tarifas por Placa](#buscar-tarifas-por-placa)
  - [Listar Proprietários](#listar-proprietários)
  - [Buscar Proprietário por Placa](#buscar-proprietário-por-placa)
  - [Listar Execuções](#listar-execuções)
  - [Detalhe de Execução](#detalhe-de-execução)
  - [Coleta Manual](#coleta-manual)
- [Modelos do Banco](#modelos-do-banco)
- [Scripts úteis](#scripts-úteis)

---

## Setup

```bash
cd pedagio-api
npm install
npm run dev        # desenvolvimento com hot-reload
# ou
npm run build && npm start  # produção
```

---

## Configuração (.env)

```env
# Banco SQLite
DATABASE_URL="file:./dev.db"

# API do Pedágio Eletrônico (consulta de passagens)
API_BASE_URL="https://api.pedagioeletronico.com.br/pe-portal-bff/api/v1"
API_ORIGIN="https://cnl.pedagioeletronico.com.br"

# Servidor
PORT=3000

# Coleta
TARIFAS_POR_EXECUCAO=1000
CRON_SCHEDULE="0 */3 * * *"        # a cada 3 horas

# API Freeflow CSG (consulta de proprietários por placa)
FREEFLOW_API="https://api.freeflow.csg.com.br"
FREEFLOW_EMAIL="seu-email@exemplo.com"
FREEFLOW_PASS="sua-senha"

# API Keys (autenticação)
API_KEY="minha-chave-super-secreta"       # master - acessa TUDO
API_KEY_TARIFAS="key-tarifas-123"         # apenas GET /api/tarifas
API_KEY_PROPRIETARIOS="key-prop-456"      # apenas GET /api/proprietarios
API_KEY_EXECUCOES="key-exec-789"          # apenas GET /api/execucoes
API_KEY_ADMIN="key-admin-000"            # apenas POST /api/coletar
```

---

## Autenticação (API Keys)

Todas as rotas `/api/*` exigem o header `X-API-Key`.

| Chave | Acesso |
|-------|--------|
| `API_KEY` (master) | Todas as rotas |
| `API_KEY_TARIFAS` | `GET /api/tarifas` e `GET /api/tarifas/*` |
| `API_KEY_PROPRIETARIOS` | `GET /api/proprietarios` e `GET /api/proprietarios/*` |
| `API_KEY_EXECUCOES` | `GET /api/execucoes` e `GET /api/execucoes/*` |
| `API_KEY_ADMIN` | `POST /api/coletar` |

**Exemplo:**
```bash
curl -H "X-API-Key: minha-chave-super-secreta" http://localhost:3000/api/tarifas
```

A rota `/health` é pública (não precisa de key).

---

## Fluxo automático

A cada 3 horas (configurável via `CRON_SCHEDULE`), a API executa:

1. **Cria email temporário** no mail.tm
2. **Cadastra conta** no pedágio eletrônico com dados fictícios (CPF, CEP, telefone válidos)
3. **Aguarda OTP** no email (polling a cada 3s, timeout 90s)
4. **Ativa conta** com o OTP → obtém JWT
5. **Consulta `/passagens`** paginado (limite: 1000 por página nas primeiras páginas, 500 e 100 depois)
6. **Salva tarifas** no SQLite (todas as ocorrências, mantendo histórico)
7. **Extrai placas únicas** da coleta
8. **Para cada placa**, consulta a Freeflow CSG API → obtém nome e email do proprietário
9. **Salva proprietário** no SQLite (upsert por placa)

O scheduler não faz a primeira coleta imediatamente — aguarda o próximo horário divisível por 3 (ex: 18:00, 21:00...). Para testar, use a [coleta manual](#coleta-manual).

---

## Endpoints

### Health Check

```
GET /health
```

Público (sem API key). Retorna status do servidor.

```bash
curl http://localhost:3000/health
```

Resposta:
```json
{ "status": "ok", "timestamp": "2026-06-24T18:00:00.000Z" }
```

---

### Listar Tarifas

```
GET /api/tarifas?page=1&limit=50&placa=XXX&execucaoId=1
```

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `page` | number | Página (default: 1) |
| `limit` | number | Itens por página (max: 100, default: 50) |
| `placa` | string | Filtro por placa |
| `execucaoId` | number | Filtro por execução |

```bash
curl -H "X-API-Key: key-tarifas-123" "http://localhost:3000/api/tarifas?page=1&limit=5"
```

Resposta:
```json
{
  "data": [
    {
      "id": 1,
      "placa": "ABC1234",
      "origem": "ERS122-Km4,6-Sul",
      "destino": "",
      "valor": 13.3,
      "concessionaria": "Concessionária Caminhos da Serra Gaúcha",
      "dataPassagem": "2026-06-24T16:13:03.000Z",
      "externalId": "8053617",
      "rawJson": "{...}",
      "dataColeta": "2026-06-24T17:49:06.005Z",
      "execucaoId": 3
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 5,
    "total": 3000,
    "totalPages": 600
  }
}
```

---

### Buscar Tarifa por ID

```
GET /api/tarifas/:id
```

```bash
curl -H "X-API-Key: key-tarifas-123" http://localhost:3000/api/tarifas/42
```

---

### Buscar Tarifas por Placa

```
GET /api/tarifas/placa/:placa?page=1&limit=50
```

```bash
curl -H "X-API-Key: key-tarifas-123" "http://localhost:3000/api/tarifas/placa/ABC1234"
```

---

### Listar Proprietários

```
GET /api/proprietarios?page=1&limit=50&busca=termo
```

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `page` | number | Página (default: 1) |
| `limit` | number | Itens por página (max: 100) |
| `busca` | string | Busca por placa, nome ou email |

```bash
curl -H "X-API-Key: key-prop-456" "http://localhost:3000/api/proprietarios?busca=João"
```

Resposta:
```json
{
  "data": [
    {
      "id": 1,
      "placa": "ABC1234",
      "nome": "João Silva",
      "email": "joao@email.com",
      "telefone": null,
      "documento": null,
      "consultadoEm": "2026-06-24T18:12:48.804Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### Buscar Proprietário por Placa

```
GET /api/proprietarios/:placa
```

```bash
curl -H "X-API-Key: key-prop-456" http://localhost:3000/api/proprietarios/ABC1234
```

---

### Listar Execuções

```
GET /api/execucoes
```

Retorna as últimas 20 execuções com contagem de tarifas.

```bash
curl -H "X-API-Key: key-exec-789" http://localhost:3000/api/execucoes
```

Resposta:
```json
[
  {
    "id": 4,
    "emailUsado": "t17823...@web-library.net",
    "iniciadaEm": "2026-06-24T18:36:35.727Z",
    "concluidaEm": "2026-06-24T18:49:00.000Z",
    "tarifasColetadas": 1000,
    "status": "completed",
    "erro": null,
    "_count": { "tarifas": 1000 }
  }
]
```

---

### Detalhe de Execução

```
GET /api/execucoes/:id
```

```bash
curl -H "X-API-Key: key-exec-789" http://localhost:3000/api/execucoes/4
```

---

### Coleta Manual

```
POST /api/coletar
```

Força uma coleta imediata. Pode levar vários minutos (cria email, aguarda OTP, consulta placas).

```bash
curl -X POST -H "X-API-Key: key-admin-000" http://localhost:3000/api/coletar
```

---

## Modelos do Banco

### Tarifa

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | Int | Auto incremento |
| `placa` | String | Placa do veículo |
| `origem` | String | Praça de pedágio (origem) |
| `destino` | String | Cidade/UF |
| `valor` | Float | Valor da passagem |
| `concessionaria` | String | Nome da concessionária |
| `dataPassagem` | DateTime | Data da passagem |
| `externalId` | String? | ID externo da passagem |
| `rawJson` | String? | JSON original da API |
| `dataColeta` | DateTime | Quando foi coletado |
| `execucaoId` | Int? | ID da execução |

### Proprietario

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | Int | Auto incremento |
| `placa` | String | Placa (único) |
| `nome` | String? | Nome do proprietário |
| `email` | String? | Email do proprietário |
| `telefone` | String? | Telefone |
| `documento` | String? | CPF/CNPJ |
| `consultadoEm` | DateTime | Data da consulta |

### Execucao

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | Int | Auto incremento |
| `emailUsado` | String? | Email temporário usado |
| `iniciadaEm` | DateTime | Início |
| `concluidaEm` | DateTime? | Fim |
| `tarifasColetadas` | Int | Quantidade de tarifas |
| `status` | String | running / completed / no_data / failed |
| `erro` | String? | Mensagem de erro |

---

## Scripts úteis

```bash
npm run dev              # Desenvolvimento com hot-reload
npm run build            # Compilar TypeScript
npm start                # Rodar em produção
npm run db:generate      # Regenerar Prisma Client
npm run db:push          # Sincronizar schema com o banco
npm run db:studio        # Abrir Prisma Studio (UI do banco)
```
