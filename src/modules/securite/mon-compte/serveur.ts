import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import { sessionsFictives } from "./fictif";
import { sessionsDepuisApi, type SessionReponse } from "./types";

/**
 * Sessions ouvertes du compte connecté (GET /moi/sessions) : ni fermées ni expirées, la plus
 * récemment active d'abord, celle de ce navigateur marquée `courante`.
 * À appeler sous une frontière <Suspense> (lecture de cookies, Cache Components).
 */
export async function lireSessions(): Promise<SessionReponse[]> {
  if (config.sessionFictive) return sessionsFictives();
  return sessionsDepuisApi(await lireApi<unknown>("/moi/sessions"));
}
