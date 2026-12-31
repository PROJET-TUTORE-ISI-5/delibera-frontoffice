import { deliberationsFictives, situationsFictives } from "@/modules/deliberation/fictif";
import { reclamationsFictives } from "@/modules/deliberation/fictif-reclamations";
import { resumesFictifs } from "@/modules/securite/utilisateurs/fictif";

import { contient, normaliser } from "./texte";
import { type ResultatsRecherche, LONGUEUR_MIN, RESULTATS_VIDES } from "./types";

const MAX = 5;

/**
 * Recherche de DELIBERA_SESSION_FICTIVE (développement seulement), sur les données fictives des
 * autres modules : mêmes rubriques et même limite que l'API, sans contrôle de permission.
 */
export function rechercherFictif(texte: string): ResultatsRecherche {
  const cherche = normaliser(texte);
  if (cherche.length < LONGUEUR_MIN) return RESULTATS_VIDES;
  const deliberations = deliberationsFictives({});
  const etudiants = new Map<string, ResultatsRecherche["etudiants"][number]>();
  for (const d of deliberations) {
    for (const s of situationsFictives(d.id)) {
      if (etudiants.has(s.matricule) || etudiants.size >= MAX) continue;
      if (!contient(cherche, s.matricule, s.nom, s.prenom, `${s.prenom} ${s.nom}`)) continue;
      etudiants.set(s.matricule, {
        id: s.inscriptionAnnuelleId,
        matricule: s.matricule,
        nomComplet: `${s.prenom} ${s.nom}`,
        deliberationId: d.id,
        situationId: s.id,
        anneeCode: d.anneeCode,
        niveauCode: d.niveauCode,
      });
    }
  }
  return {
    etudiants: [...etudiants.values()],
    deliberations: deliberations
      .filter((d) => contient(cherche, d.anneeCode, d.niveauCode, d.cycleLibelle))
      .slice(0, MAX)
      .map(({ id, anneeCode, niveauCode, cycleLibelle, statut }) => ({
        id,
        anneeCode,
        niveauCode,
        cycleLibelle,
        statut,
      })),
    comptes: resumesFictifs()
      .filter((c) => contient(cherche, c.prenom, c.nom, c.email, `${c.prenom} ${c.nom}`))
      .slice(0, MAX)
      .map((c) => ({
        id: c.id,
        nomComplet: `${c.prenom} ${c.nom}`,
        email: c.email,
        statut: c.statut,
      })),
    reclamations: deliberations
      .flatMap((d) =>
        reclamationsFictives(d.id).map((r) => ({
          id: r.id,
          numero: r.numero,
          deliberationId: d.id,
          matricule: r.matricule,
          nomComplet: `${r.prenom} ${r.nom}`,
          statut: r.statut,
          anneeCode: d.anneeCode,
          niveauCode: d.niveauCode,
        })),
      )
      .filter((r) => contient(cherche, r.numero, r.matricule, r.nomComplet))
      .slice(0, MAX),
  };
}
