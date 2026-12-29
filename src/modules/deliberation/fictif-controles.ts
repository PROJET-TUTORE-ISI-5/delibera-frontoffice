import "server-only";

import { ErreurApi } from "@/lib/api/probleme";
import { pvSigneAJourFictif } from "@/modules/documents/fictif";

import { deliberationFictive, situationsFictives, stock } from "./fictif";
import { syntheseFictive } from "./fictif-cloture";
import { rattrapageFictif } from "./fictif-rattrapage";
import type { CodeControle, Controle, ControlesDeliberation } from "./types";

/**
 * « Prêt à clôturer ? » en session fictive, comme GET /deliberations/{id}/controles (décision
 * 0046 de l'API). Les comptes fictifs du jury sont tous actifs : JURY_INACTIF vaut 0.
 */

/** Au-delà de ce nombre de relèvements sur un étudiant, un avertissement. */
const SEUIL_RELEVEMENTS = 3;

const bloquant = (code: CodeControle, nombre: number, message: string): Controle => ({
  code,
  gravite: "BLOQUANT",
  satisfait: nombre === 0,
  nombre,
  message,
});

const avertissement = (code: CodeControle, nombre: number, message: string): Controle => ({
  ...bloquant(code, nombre, message),
  gravite: "AVERTISSEMENT",
});

export function controlesFictifs(deliberationId: number): ControlesDeliberation {
  const d = deliberationFictive(deliberationId);
  const controles: Controle[] = [];
  let etape: ControlesDeliberation["etape"] = null;
  if (d.statut === "EN_PREPARATION" || d.statut === "PRE_DELIBEREE") {
    etape = "OUVERTURE_SEANCE";
    const signalees =
      d.statut === "PRE_DELIBEREE"
        ? rattrapageFictif(deliberationId).lignes.filter((l) => l.etat === "SIGNALEE").length
        : 0;
    controles.push(
      bloquant(
        "PRE_DELIBERATION_ABSENTE",
        d.statut === "PRE_DELIBEREE" ? 0 : 1,
        "La pré-délibération doit être lancée.",
      ),
      bloquant(
        "JURY_NON_CONSTITUE",
        d.jury.some((m) => m.qualite === "PRESIDENT") ? 0 : 1,
        "Le jury doit être constitué, avec son président.",
      ),
      bloquant("NOTES_SIGNALEES", signalees, "Notes de rattrapage signalées à traiter."),
    );
  } else if (d.statut === "EN_SEANCE" || d.statut === "ROUVERTE") {
    etape = "CLOTURE";
    const synthese = syntheseFictive(deliberationId);
    const situations = situationsFictives(deliberationId);
    const ecarts = situations.filter(
      (s) => s.etatDecide && s.etatPropose !== "A_DELIBERER" && s.etatDecide !== s.etatPropose,
    ).length;
    const nombreux = situations.filter(
      (s) => (stock().relevements.get(s.inscriptionAnnuelleId)?.length ?? 0) > SEUIL_RELEVEMENTS,
    ).length;
    controles.push(
      bloquant("DOSSIERS_EN_ATTENTE", synthese.enAttente.length, "Dossiers sans décision."),
      bloquant(
        "INSCRITS_SANS_SITUATION",
        synthese.sansSituation.length,
        "Inscrits sans situation.",
      ),
      bloquant("JURY_INACTIF", 0, "Membres du jury au compte inactif."),
      avertissement("DECISIONS_ECARTEES", ecarts, "Décisions écartées de la proposition."),
      avertissement("RELEVEMENTS_NOMBREUX", nombreux, "Étudiants aux relèvements nombreux."),
    );
  } else if (!d.datePublication) {
    etape = "PUBLICATION";
    controles.push(
      bloquant("PV_NON_SIGNE", pvSigneAJourFictif(deliberationId) ? 0 : 1, "PV à signer."),
    );
  }
  return {
    deliberationId,
    statut: d.statut,
    etape,
    pret: controles.every((c) => c.satisfait || c.gravite === "AVERTISSEMENT"),
    controles,
  };
}

/** Refus de l'étape si l'un de ses contrôles bloquants n'est pas satisfait, comme l'API. */
export function exigerControlesFictifs(deliberationId: number, code: CodeControle): void {
  const controle = controlesFictifs(deliberationId).controles.find((c) => c.code === code);
  if (controle && !controle.satisfait) {
    throw new ErreurApi({ status: 422, code, detail: controle.message });
  }
}
