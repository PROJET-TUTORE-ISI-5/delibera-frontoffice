"use client";

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { VARIABLE } from "@/modules/regles/libelles";

import { chargerSimulation, simulerSeuils } from "../actions-simulation";
import { cheminDossier, libelleEtat } from "../libelles";
import { ETATS_DECISION, type SeuilSimule, type SimulationDeliberation } from "../types";

/** Saisie d'un seuil : texte libre, virgule acceptée ; vide pour le seuil limite = aucun. */
type Saisie = { valeur: string; seuilLimite: string };

const nombre = (texte: string): number | null => {
  const n = Number(texte.trim().replace(",", "."));
  return texte.trim() === "" || !Number.isFinite(n) ? null : n;
};

/**
 * « Simuler des seuils » (décision 0047 de l'API) : le jury change les seuils de la règle figée
 * et voit les propositions qui changeraient. Rien n'est enregistré.
 */
export function SimulationSeuils({ deliberationId }: { deliberationId: number }) {
  const t = useTranslations("deliberation.simulation");
  const texte = useTexte();
  const [simulation, setSimulation] = useState<SimulationDeliberation>();
  const [resultat, setResultat] = useState<SimulationDeliberation>();
  const [saisies, setSaisies] = useState<Record<number, Saisie>>({});
  const [erreur, setErreur] = useState<string>();
  const [chargement, demarrerChargement] = useTransition();
  const [calcul, demarrerCalcul] = useTransition();

  function ouvrir() {
    setErreur(undefined);
    setResultat(undefined);
    demarrerChargement(async () => {
      const r = await chargerSimulation(deliberationId);
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      setSimulation(r.valeur);
      setSaisies(
        Object.fromEntries(
          r.valeur.regles.flatMap((regle) =>
            regle.conditions.map((c) => [
              c.id,
              { valeur: String(c.valeur), seuilLimite: c.seuilLimite?.toString() ?? "" },
            ]),
          ),
        ),
      );
    });
  }

  function simuler() {
    if (!simulation) return;
    const seuils: SeuilSimule[] = [];
    for (const c of simulation.regles.flatMap((r) => r.conditions)) {
      const s = saisies[c.id];
      if (!s) continue;
      const valeur = nombre(s.valeur);
      const seuilLimite = nombre(s.seuilLimite);
      if (valeur === null || (s.seuilLimite.trim() !== "" && seuilLimite === null)) {
        setErreur(t("nombreAttendu"));
        return;
      }
      if (valeur !== c.valeur || seuilLimite !== c.seuilLimite) {
        seuils.push({ conditionId: c.id, valeur, seuilLimite });
      }
    }
    if (seuils.length === 0) {
      setErreur(t("aucunChangement"));
      return;
    }
    setErreur(undefined);
    demarrerCalcul(async () => {
      const r = await simulerSeuils(deliberationId, seuils);
      if (r.ok) setResultat(r.valeur);
      else setErreur(r.message);
    });
  }

  const etats = resultat
    ? ETATS_DECISION.filter((e) => (resultat.avant[e] ?? 0) > 0 || (resultat.apres[e] ?? 0) > 0)
    : [];

  return (
    <>
      <Button variant="secondary" onClick={ouvrir} loading={chargement}>
        <FlaskConical />
        {t("ouvrir")}
      </Button>
      {erreur && !simulation ? (
        <Alert variant="danger">
          <AlertDescription>{erreur}</AlertDescription>
        </Alert>
      ) : null}
      <Dialog open={!!simulation} onOpenChange={(o) => !o && setSimulation(undefined)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("titre")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          {simulation?.regles.map((regle) => (
            <section key={regle.code} className="flex flex-col gap-2 text-sm">
              <h3 className="font-semibold text-fg-primary">
                {t("regle", { code: regle.code, version: regle.version })}
              </h3>
              {regle.conditions.map((c) => (
                <div key={c.id} className="grid grid-cols-[1fr_6rem_6rem] items-end gap-2">
                  <span className="pb-2 text-fg-secondary">
                    {texte(VARIABLE[c.variable].libelle)}
                    {c.cible ? ` ${c.cible}` : ""} {c.operateur}
                  </span>
                  <label className="flex flex-col gap-1 text-xs text-fg-tertiary">
                    {t("valeur")}
                    <Input
                      inputMode="decimal"
                      value={saisies[c.id]?.valeur ?? ""}
                      onChange={(e) =>
                        setSaisies((s) => ({
                          ...s,
                          [c.id]: { ...s[c.id]!, valeur: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-fg-tertiary">
                    {t("seuilLimite")}
                    <Input
                      inputMode="decimal"
                      disabled={!c.derogeable}
                      value={saisies[c.id]?.seuilLimite ?? ""}
                      onChange={(e) =>
                        setSaisies((s) => ({
                          ...s,
                          [c.id]: { ...s[c.id]!, seuilLimite: e.target.value },
                        }))
                      }
                    />
                  </label>
                </div>
              ))}
            </section>
          ))}
          {erreur && simulation ? (
            <Alert variant="danger">
              <AlertDescription>{erreur}</AlertDescription>
            </Alert>
          ) : null}
          {resultat ? (
            <section className="flex flex-col gap-2 text-sm" aria-live="polite">
              <h3 className="font-semibold text-fg-primary">{t("effet")}</h3>
              <table className="w-full text-left">
                <thead className="text-xs text-fg-tertiary">
                  <tr>
                    <th scope="col" className="py-1 font-medium">
                      {t("proposition")}
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      {t("actuel")}
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      {t("simule")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {etats.map((e) => (
                    <tr key={e}>
                      <th scope="row" className="py-1.5 font-normal text-fg-secondary">
                        {texte(libelleEtat(e))}
                      </th>
                      <td className="py-1.5 text-right tabular-nums">{resultat.avant[e] ?? 0}</td>
                      <td className="py-1.5 text-right font-medium tabular-nums">
                        {resultat.apres[e] ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {resultat.changements.length === 0 ? (
                <p className="text-fg-tertiary">{t("aucunEtudiant")}</p>
              ) : (
                <ul className="flex max-h-48 flex-col divide-y divide-border-divider overflow-y-auto">
                  {resultat.changements.map((c) => (
                    <li
                      key={c.situationId}
                      className="flex items-center justify-between gap-3 py-1.5"
                    >
                      <Link
                        href={cheminDossier(deliberationId, c.situationId)}
                        className="text-brand-blue hover:underline"
                      >
                        {c.nom} {c.prenom}
                      </Link>
                      <span className="text-xs text-fg-secondary">
                        {t("changement", {
                          avant: texte(libelleEtat(c.avant)),
                          apres: texte(libelleEtat(c.apres)),
                        })}
                        {c.decisionJury
                          ? ` · ${t("decisionJury", { etat: texte(libelleEtat(c.decisionJury)) })}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-fg-tertiary">{t("rienEnregistre")}</p>
            </section>
          ) : null}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSimulation(undefined)}>
              {t("fermer")}
            </Button>
            <Button variant="primary" onClick={simuler} loading={calcul}>
              <FlaskConical />
              {t("simuler")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
