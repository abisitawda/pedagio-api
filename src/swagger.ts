export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Pedágio API",
    description:
      "API para consulta e coleta de tarifas de pedágio eletrônico. Automatiza a extração de passagens do Portal Pedagio Eletronico e consulta de proprietários via Freeflow CSG.",
    version: "1.0.0",
  },
  servers: [
    {
      url: "/",
      description: "Produção",
    },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Verifica se a API está online",
        security: [],
        responses: {
          "200": {
            description: "API saudável",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "ok" },
                    timestamp: {
                      type: "string",
                      format: "date-time",
                      example: "2025-01-01T00:00:00.000Z",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/tarifas": {
      get: {
        tags: ["Tarifas"],
        summary: "Lista tarifas com paginação",
        description: "Retorna tarifas de pedágio com suporte a filtros por placa e ID de execução.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "page",
            in: "query",
            description: "Número da página (mínimo 1)",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            description: "Itens por página (máximo 100)",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
          {
            name: "placa",
            in: "query",
            description: "Filtrar por placa do veículo",
            schema: { type: "string", example: "ABC1D23" },
          },
          {
            name: "execucaoId",
            in: "query",
            description: "Filtrar por ID de execução",
            schema: { type: "integer", example: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Lista paginada de tarifas",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Tarifa" },
                    },
                    pagination: { $ref: "#/components/schemas/Paginacao" },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/tarifas/{id}": {
      get: {
        tags: ["Tarifas"],
        summary: "Obtém uma tarifa pelo ID",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "ID da tarifa",
            schema: { type: "integer", example: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Tarifa encontrada",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Tarifa" },
              },
            },
          },
          "400": {
            description: "ID inválido",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: { type: "string", example: "ID invalido" },
                  },
                },
              },
            },
          },
          "404": {
            description: "Tarifa não encontrada",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Tarifa nao encontrada",
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/tarifas/placa/{placa}": {
      get: {
        tags: ["Tarifas"],
        summary: "Lista tarifas por placa do veículo",
        description: "Retorna todas as tarifas associadas a uma placa, com paginação.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "placa",
            in: "path",
            required: true,
            description: "Placa do veículo",
            schema: { type: "string", example: "ABC1D23" },
          },
          {
            name: "page",
            in: "query",
            description: "Número da página (mínimo 1)",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            description: "Itens por página (máximo 100)",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
        ],
        responses: {
          "200": {
            description: "Lista paginada de tarifas da placa",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Tarifa" },
                    },
                    pagination: { $ref: "#/components/schemas/Paginacao" },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/execucoes": {
      get: {
        tags: ["Execuções"],
        summary: "Lista as últimas execuções",
        description: "Retorna as 20 execuções mais recentes com contagem de tarifas.",
        security: [{ ApiKeyAuth: [] }],
        responses: {
          "200": {
            description: "Lista de execuções",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Execucao" },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/execucoes/{id}": {
      get: {
        tags: ["Execuções"],
        summary: "Obtém uma execução pelo ID",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "ID da execução",
            schema: { type: "integer", example: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Execução encontrada",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Execucao" },
              },
            },
          },
          "400": {
            description: "ID inválido",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: { type: "string", example: "ID invalido" },
                  },
                },
              },
            },
          },
          "404": {
            description: "Execução não encontrada",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Execucao nao encontrada",
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/coletar": {
      post: {
        tags: ["Coleta"],
        summary: "Dispara coleta manual de tarifas",
        description:
          "Inicia manualmente o processo de coleta de tarifas (cria email temporário, cadastra no portal, aguarda OTP e extrai passagens).",
        security: [{ ApiKeyAuth: [] }],
        responses: {
          "200": {
            description: "Coleta iniciada com sucesso",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Coleta manual iniciada",
                    },
                  },
                },
              },
            },
          },
          "500": {
            description: "Erro interno na coleta",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: { type: "string", example: "Erro ao coletar" },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/proprietarios": {
      get: {
        tags: ["Proprietários"],
        summary: "Lista proprietários com paginação",
        description: "Retorna proprietários consultados, com busca textual por placa, nome ou email.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "page",
            in: "query",
            description: "Número da página (mínimo 1)",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            description: "Itens por página (máximo 100)",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
          {
            name: "busca",
            in: "query",
            description: "Termo de busca (busca por placa, nome ou email)",
            schema: { type: "string", example: "ABC1D23" },
          },
        ],
        responses: {
          "200": {
            description: "Lista paginada de proprietários",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Proprietario" },
                    },
                    pagination: { $ref: "#/components/schemas/Paginacao" },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/proprietarios/{placa}": {
      get: {
        tags: ["Proprietários"],
        summary: "Obtém um proprietário pela placa",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "placa",
            in: "path",
            required: true,
            description: "Placa do veículo",
            schema: { type: "string", example: "ABC1D23" },
          },
        ],
        responses: {
          "200": {
            description: "Proprietário encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Proprietario" },
              },
            },
          },
          "404": {
            description: "Proprietário não encontrado",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Proprietario nao encontrado para esta placa",
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/debitos": {
      get: {
        tags: ["Débitos"],
        summary: "Lista débitos com paginação",
        description: "Retorna débitos de pedágio por placa, com busca textual.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
          {
            name: "busca",
            in: "query",
            description: "Filtrar por placa",
            schema: { type: "string", example: "ABC1D23" },
          },
        ],
        responses: {
          "200": {
            description: "Lista paginada de débitos",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Debito" },
                    },
                    pagination: { $ref: "#/components/schemas/Paginacao" },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/debitos/{placa}": {
      get: {
        tags: ["Débitos"],
        summary: "Obtém débito de uma placa",
        description: "Retorna débito da placa (consulta automaticamente se não existir).",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "placa",
            in: "path",
            required: true,
            schema: { type: "string", example: "ABC1D23" },
          },
        ],
        responses: {
          "200": {
            description: "Débito da placa",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Debito" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/debitos/consultar/{execucaoId}": {
      post: {
        tags: ["Débitos"],
        summary: "Dispara consulta de débitos em massa por execução",
        description: "Consulta débitos de todas as placas de uma execução específica no Freeflow.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "execucaoId",
            in: "path",
            required: true,
            description: "ID da execução",
            schema: { type: "integer", example: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Consulta concluída",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Consulta de debitos concluida" },
                    execucaoId: { type: "integer" },
                    total: { type: "integer" },
                    erros: { type: "array", items: { type: "string" } },
                  },
                },
              },
            },
          },
          "400": { description: "ID inválido" },
          "404": { description: "Execução não encontrada" },
          "500": { description: "Erro interno" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/debitos/consultar/{placa}": {
      post: {
        tags: ["Débitos"],
        summary: "Dispara consulta de débito de uma placa",
        description: "Consulta débito de uma placa específica no Freeflow.",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: "placa",
            in: "path",
            required: true,
            schema: { type: "string", example: "ABC1D23" },
          },
        ],
        responses: {
          "200": {
            description: "Débito consultado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Debito" },
              },
            },
          },
          "500": { description: "Erro interno" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
  },
  components: {
    schemas: {
      Tarifa: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          placa: { type: "string", example: "ABC1D23" },
          origem: { type: "string", example: "Praca Pedagio SP-123" },
          destino: { type: "string", example: "Sao Paulo/SP" },
          valor: { type: "number", format: "float", example: 14.5 },
          concessionaria: { type: "string", example: "CCR Rodovias" },
          dataPassagem: {
            type: "string",
            format: "date-time",
            example: "2025-01-01T10:30:00.000Z",
          },
          externalId: {
            type: "string",
            nullable: true,
            example: "ext_abc123",
          },
          rawJson: {
            type: "string",
            nullable: true,
            description: "Payload original da API externa",
          },
          dataColeta: {
            type: "string",
            format: "date-time",
            example: "2025-01-01T12:00:00.000Z",
          },
          execucaoId: {
            type: "integer",
            nullable: true,
            example: 1,
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },
      Execucao: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          emailUsado: {
            type: "string",
            nullable: true,
            example: "temp@mail.tm",
          },
          iniciadaEm: {
            type: "string",
            format: "date-time",
            example: "2025-01-01T12:00:00.000Z",
          },
          concluidaEm: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          tarifasColetadas: { type: "integer", example: 42 },
          status: {
            type: "string",
            enum: ["running", "completed", "no_data", "failed"],
            example: "completed",
          },
          erro: { type: "string", nullable: true, example: null },
          _count: {
            type: "object",
            properties: {
              tarifas: { type: "integer", example: 42 },
            },
          },
        },
      },
      Proprietario: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          placa: { type: "string", example: "ABC1D23" },
          nome: { type: "string", nullable: true, example: "Joao Silva" },
          email: {
            type: "string",
            nullable: true,
            example: "joao@email.com",
          },
          telefone: {
            type: "string",
            nullable: true,
            example: "11999999999",
          },
          documento: {
            type: "string",
            nullable: true,
            example: "123.456.789-00",
          },
          rawJson: {
            type: "string",
            nullable: true,
            description: "Payload original da API Freeflow",
          },
          consultadoEm: {
            type: "string",
            format: "date-time",
          },
          atualizadoEm: {
            type: "string",
            format: "date-time",
          },
        },
      },
      Debito: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          placa: { type: "string", example: "ABC1D23" },
          totalCobrancas: { type: "integer", example: 20 },
          totalValor: { type: "number", format: "float", example: 194.0 },
          cobrancasAbertas: { type: "integer", example: 20 },
          valorAberto: { type: "number", format: "float", example: 194.0 },
          ultimaConsulta: { type: "string", format: "date-time" },
          rawJson: { type: "string", nullable: true },
        },
      },
      Paginacao: {
        type: "object",
        properties: {
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 50 },
          total: { type: "integer", example: 100 },
          totalPages: { type: "integer", example: 2 },
        },
      },
    },
    securitySchemes: {
      ApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "X-API-Key",
        description:
          "Chave de API. Pode ser a chave mestre (acesso total) ou uma chave específica com permissão para o recurso desejado (tarifas, proprietarios, execucoes, debitos, admin).",
      },
    },
    responses: {
      Unauthorized: {
        description: "API key não fornecida",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                error: {
                  type: "string",
                  example: "API key nao fornecida. Use o header X-API-Key",
                },
              },
            },
          },
        },
      },
      Forbidden: {
        description: "API key inválida ou sem permissão",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                error: {
                  type: "string",
                  example: "API key invalida ou sem permissao para esta rota",
                },
              },
            },
          },
        },
      },
    },
  },
};
