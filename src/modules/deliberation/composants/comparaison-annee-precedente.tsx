"use client";

import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { libelleEtat } from "../libelles";
import { ETATS_DECISION, type SyntheseDeliberation } from "../types";

/** Part d'un résultat, en pour cent d'un effectif (0 sans effectif). */
export function taux(nombre: number | undefined, effectif: number): number {
  return effectif > 0 ? ((nombre ?? 0) * 100) / effectif : 0;
}

/**
 * Comparaison avec la délibération clôturée N-1 du même niveau (décision 0047 de l'API) : part
 * de chaque résultat retenu, cette année et l'an dernier, et l'écart en points.
 */
export function ComparaisonAnneePrecedente({ synthese: s }: { synthese: SyntheseDeliberation }) {
  const t = useTranslations("deliberation.comparaison");
  const texte = useTexte();
  const n1 = s.anneePrecedente;
  if (!n1) return null;
  const etats = ETATS_DECISION.filter(
    (e) => (s.parResultat[e] ?? 0) > 0 || (n1.parResultat[e] ?? 0) > 0,
  );
  const pourcent = (x: number) => `${Math.round(x)} %`;
  return (
    <section className="flex flex-col gap-1 text-sm">
      <h3 className="font-semibold text-fg-primary">{t("titre", { annee: n1.anneeCode })}</h3>
      <table className="w-full text-left">
        <thead className="text-xs text-fg-tertiary">
          <tr>
            <th scope="col" className="py-1 font-medium">
              {t("resultat")}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {t("cetteAnnee")}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {n1.anneeCode}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {t("ecart")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {etats.map((e) => {
            const maintenant = taux(s.parResultat[e], s.situations);
            const avant = taux(n1.parResultat[e], n1.situations);
            const ecart = Math.round(maintenant - avant);
            return (
              <tr key={e}>
                <th scope="row" className="py-1.5 font-normal text-fg-secondary">
                  {texte(libelleEtat(e))}
                </th>
                <td className="py-1.5 text-right tabular-nums">{pourcent(maintenant)}</td>
                <td className="py-1.5 text-right tabular-nums">{pourcent(avant)}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">
                  {t("points", { ecart: ecart > 0 ? `+${ecart}` : String(ecart) })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-fg-tertiary">
        {t("effectifs", { maintenant: s.situations, avant: n1.situations })}
      </p>
    </section>
  );
}
