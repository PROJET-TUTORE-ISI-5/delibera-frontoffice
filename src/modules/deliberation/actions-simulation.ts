"use server";

import { z } from "zod";

import { messageErreurApi, texteServeur } from "@/i18n/serveur";
import { appelerApi } from "@/lib/api/serveur";
import { estErreurApi } from "@/lib/api/probleme";
import { config } from "@/lib/config";

import { simulationFictive } from "./fictif-simulation";
import type { ResultatAction, SeuilSimule, SimulationDeliberation } from "./types";

/**
 * Simulation des seuils pendant la séance (décision 0047 de l'API) : lecture des règles figées,
 * puis réévaluation des propositions. Rien n'est enregistré.
 */

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  TRANSITION_INTERDITE: "deliberation.serveur.simulationHorsSeance",
  CONDITION_INCONNUE: "deliberation.serveur.conditionInconnue",
  SEUIL_LIMITE_INVALIDE: "deliberation.serveur.seuilLimiteInvalide",
  SEUIL_LIMITE_SANS_DEROGATION: "deliberation.serveur.seuilLimiteSansDerogation",
};

async function echec(erreur: unknown): Promise<{ ok: false; message: string; code?: string }> {
  if (!estErreurApi(erreur)) {
    return { ok: false, message: await texteServeur("deliberation.serveur.inattendue") };
  }
  const cle = erreur.code ? MESSAGES[erreur.code] : undefined;
  const message = cle
    ? await texteServeur(cle)
    : await messageErreurApi(erreur, erreur.messageUtilisateur);
  return { ok: false, message, code: erreur.code ?? undefined };
}

const schemaSeuils = z
  .array(
    z.object({
      conditionId: z.number().int().positive(),
      valeur: z.number().finite(),
      seuilLimite: z.number().finite().nullable(),
    }),
  )
  .min(1);

export async function chargerSimulation(
  deliberationId: number,
): Promise<ResultatAction<SimulationDeliberation>> {
  try {
    const valeur = config.sessionFictive
      ? simulationFictive(deliberationId)
      : await appelerApi<SimulationDeliberation>(`/deliberations/${deliberationId}/simulation`, {
          methode: "GET",
        });
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function simulerSeuils(
  deliberationId: number,
  seuils: SeuilSimule[],
): Promise<ResultatAction<SimulationDeliberation>> {
  const verifies = schemaSeuils.safeParse(seuils);
  if (!verifies.success) {
    return { ok: false, message: await texteServeur("deliberation.serveur.seuilsInvalides") };
  }
  try {
    const valeur = config.sessionFictive
      ? simulationFictive(deliberationId, verifies.data)
      : await appelerApi<SimulationDeliberation>(`/deliberations/${deliberationId}/simulation`, {
          methode: "POST",
          corps: { seuils: verifies.data },
        });
    return { ok: true, valeur };
  } catch (erreur) {
    return echec(erreur);
  }
}
