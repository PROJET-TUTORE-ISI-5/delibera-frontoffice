import { Gavel, History, Scale, type LucideIcon } from "lucide-react";

import { DecisionBadge, type EtatDecision } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/utils";

/** Les trois garanties de la plateforme (maquette « Auth/Panneau »). */
export const GARANTIES: ReadonlyArray<{ icone: LucideIcon; texte: string }> = [
  { icone: Scale, texte: "Règles de passage paramétrées pour chaque école et chaque niveau" },
  { icone: Gavel, texte: "Décisions du jury motivées, situations recalculées en direct" },
  { icone: History, texte: "Chaque modification consignée au journal d’audit" },
];

/**
 * Aperçu décoratif du suivi d'une délibération, volontairement flouté : données fictives, sans
 * valeur, masquées aux technologies d'assistance (aria-hidden).
 */
const APERCU_INDICATEURS = [
  { valeur: "112", libelle: "Admis", ton: "success" },
  { valeur: "9", libelle: "À délibérer", ton: "warning" },
  { valeur: "14", libelle: "Ajourné", ton: "danger" },
] as const;

const APERCU_LIGNES: ReadonlyArray<{ matricule: string; nom: string; etat: EtatDecision }> = [
  { matricule: "FIC24-0157", nom: "EXEMPLE Paul", etat: "A_DELIBERER" },
  { matricule: "FIC24-0167", nom: "FICTIF Ivan", etat: "ADMIS" },
  { matricule: "FIC24-0182", nom: "MODELE Sandra", etat: "SOUS_CONDITION" },
];

/** Grille fine sur le dégradé bleu, estompée vers le bas. */
const GRILLE = {
  backgroundImage:
    "linear-gradient(color-mix(in srgb, var(--fg-inverse) 9%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--fg-inverse) 9%, transparent) 1px, transparent 1px)",
  backgroundSize: "32px 32px",
} as const;

/**
 * Panneau droit des écrans d'authentification : promesse, trois garanties et aperçu du suivi de
 * délibération (StatCard, DecisionBadge). Pas de composant équivalent dans le design system.
 */
export function PanneauPromesse({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "relative isolate flex-col justify-between gap-10 overflow-hidden bg-[linear-gradient(155deg,var(--brand-blue-press)_11%,var(--brand-blue)_54%,var(--brand-blue-light)_89%)] p-16",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        style={GRILLE}
      />
      <div className="flex max-w-[500px] flex-col">
        <p className="text-sm font-medium text-fg-inverse/80">
          Plateforme de délibération des étudiants
        </p>
        <p className="mt-3 text-[32px] leading-[38px] font-semibold tracking-tight text-fg-inverse">
          Des délibérations justes, rapides et traçables.
        </p>
        <ul className="mt-7 flex flex-col gap-3.5">
          {GARANTIES.map(({ icone: Icone, texte }) => (
            <li key={texte} className="flex items-start gap-3 text-base text-fg-inverse/90">
              <Icone className="mt-[3px] size-[18px] shrink-0" aria-hidden />
              {texte}
            </li>
          ))}
        </ul>
      </div>

      <div
        aria-hidden
        className="flex w-full max-w-[540px] flex-col gap-3.5 rounded-(--radius-card) bg-bg-surface p-5 shadow-(--shadow-pop)"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-fg-primary">Suivi de la délibération</p>
          <p className="text-xs text-fg-tertiary">Ing 1 · 2025-2026</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5 blur-[6px] select-none">
          {APERCU_INDICATEURS.map((i) => (
            <StatCard key={i.libelle} value={i.valeur} label={i.libelle} tone={i.ton} />
          ))}
        </div>
        <div className="divide-y divide-border-divider overflow-hidden rounded-(--radius-row) border border-border-subtle blur-[6px] select-none">
          {APERCU_LIGNES.map((l) => (
            <div key={l.matricule} className="flex items-center gap-3 px-3 py-2">
              <span className="text-xs text-fg-tertiary">{l.matricule}</span>
              <span className="flex-1 text-sm text-fg-ink">{l.nom}</span>
              <DecisionBadge etat={l.etat} />
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
