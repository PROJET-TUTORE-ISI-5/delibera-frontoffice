"use client";

import { CheckCircle2, Circle, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps, type ReactNode } from "react";

import { BoutonEnvoi } from "@/components/espace/formulaire";
import { InputField } from "@/components/ui/input-field";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import {
  CRITERES_MOT_DE_PASSE,
  evaluerMotDePasse,
  LONGUEUR_MIN_MOT_DE_PASSE,
  type NiveauMotDePasse,
} from "../schemas";

/** Champ de mot de passe avec le bouton « œil » qui affiche ou masque la saisie. */
export function ChampMotDePasse(
  props: Omit<ComponentProps<typeof InputField>, "type" | "rightItem">,
) {
  const t = useTranslations("securite.motDePasse");
  const [visible, setVisible] = useState(false);
  return (
    <InputField
      {...props}
      type={visible ? "text" : "password"}
      rightItem={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("masquer") : t("afficher")}
          aria-pressed={visible}
          className="flex cursor-pointer items-center rounded-sm text-fg-tertiary outline-none hover:text-fg-primary focus-visible:shadow-(--shadow-focus)"
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      }
    />
  );
}

const JAUGE: Record<
  Exclude<NiveauMotDePasse, "vide">,
  { valeur: number; ton: "danger" | "warning" | "success"; texte: string }
> = {
  faible: { valeur: 30, ton: "danger", texte: "text-status-danger" },
  moyen: { valeur: 60, ton: "warning", texte: "text-badge-orange" },
  robuste: { valeur: 100, ton: "success", texte: "text-status-success" },
};

/** Jauge de robustesse et critères cochés au fil de la saisie (aide, l'API reste seule juge). */
export function JaugeMotDePasse({ motDePasse }: { motDePasse: string }) {
  const t = useTranslations("securite.motDePasse");
  const { niveau, criteres } = evaluerMotDePasse(motDePasse);
  const jauge = niveau === "vide" ? undefined : JAUGE[niveau];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Progress
          value={jauge?.valeur ?? 0}
          tone={jauge?.ton ?? "brand"}
          aria-label={t("robustesse")}
          className="flex-1"
        />
        <span
          className={cn("min-w-14 text-right text-xs", jauge?.texte ?? "text-fg-tertiary")}
          aria-live="polite"
        >
          {niveau === "vide" ? "" : t(`niveaux.${niveau}`)}
        </span>
      </div>
      <ul className="flex flex-col gap-1.5" aria-label={t("regles")}>
        {CRITERES_MOT_DE_PASSE.map((c) => {
          const ok = criteres[c.cle];
          return (
            <li
              key={c.cle}
              className={cn(
                "flex items-center gap-2 text-sm",
                ok ? "text-fg-ink" : "text-fg-tertiary",
              )}
            >
              {ok ? (
                <CheckCircle2 className="size-4 text-status-success" aria-hidden />
              ) : (
                <Circle className="size-4 text-fg-quaternary" aria-hidden />
              )}
              {t(`criteres.${c.cle}`, { min: LONGUEUR_MIN_MOT_DE_PASSE })}
              <span className="sr-only">{ok ? t("respecte") : t("aRespecter")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Nouveau mot de passe + confirmation + bouton d'envoi (réinitialisation, activation, changement
 * imposé, « Mon compte »). Le bouton reste désactivé tant que les règles ne sont pas respectées ou
 * que les deux saisies diffèrent ; la Server Function revalide tout (zod) et l'API reste juge
 * (BNF05). `pied` remplace le bouton pleine largeur (boîte de dialogue : « Annuler »,
 * « Enregistrer ») et reçoit `pret`.
 */
export function ChampsNouveauMotDePasse({
  erreurs,
  libelleBouton,
  pied,
}: {
  erreurs?: Record<string, string>;
  libelleBouton: string;
  pied?: (pret: boolean) => ReactNode;
}) {
  const t = useTranslations();
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { niveau } = evaluerMotDePasse(motDePasse);
  const differents = confirmation.length > 0 && confirmation !== motDePasse;
  const pret = niveau === "robuste" && confirmation === motDePasse;

  return (
    <>
      <div className="flex flex-col gap-3">
        <ChampMotDePasse
          label={t("securite.motDePasse.nouveau")}
          name="motDePasse"
          autoComplete="new-password"
          required
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          error={erreurs?.motDePasse}
        />
        <JaugeMotDePasse motDePasse={motDePasse} />
      </div>
      <ChampMotDePasse
        label={t("securite.motDePasse.confirmer")}
        name="confirmation"
        autoComplete="new-password"
        placeholder={t("securite.motDePasse.confirmerAide")}
        required
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
        error={differents ? t("validation.motsDePasseDifferents") : erreurs?.confirmation}
      />
      {pied ? (
        pied(pret)
      ) : (
        <BoutonEnvoi className="w-full" disabled={!pret}>
          {libelleBouton}
        </BoutonEnvoi>
      )}
    </>
  );
}
