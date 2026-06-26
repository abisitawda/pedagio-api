import { Request, Response, NextFunction } from "express";
import { config } from "../config";

type RoutePermission = "tarifas" | "proprietarios" | "execucoes" | "debitos" | "admin";

const routeKeyMap: Record<RoutePermission, string | undefined> = {
  tarifas: config.apiKeyTarifas,
  proprietarios: config.apiKeyProprietarios,
  execucoes: config.apiKeyExecucoes,
  debitos: config.apiKeyDebitos,
  admin: config.apiKeyAdmin,
};

function detectPermission(path: string, method: string): RoutePermission | null {
  if (path.startsWith("/tarifas")) return "tarifas";
  if (path.startsWith("/proprietarios")) return "proprietarios";
  if (path.startsWith("/execucoes")) return "execucoes";
  if (path.startsWith("/debitos")) return "debitos";
  if (path === "/coletar" && method === "POST") return "admin";
  return null;
}

export function apiKeyAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.headers["x-api-key"] as string | undefined;

  if (!key) {
    res.status(401).json({ error: "API key nao fornecida. Use o header X-API-Key" });
    return;
  }

  if (config.apiKey && key === config.apiKey) {
    return next();
  }

  const permission = detectPermission(req.path, req.method);
  if (permission) {
    const routeKey = routeKeyMap[permission];
    if (routeKey && key === routeKey) {
      return next();
    }
  }

  res.status(403).json({ error: "API key invalida ou sem permissao para esta rota" });
}
