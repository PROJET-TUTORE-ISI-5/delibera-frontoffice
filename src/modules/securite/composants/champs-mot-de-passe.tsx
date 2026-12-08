"use client";

import { CheckCircle2, Circle, Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

import { BoutonEnvoi } from "@/components/espace/formulaire";
import { InputField } from "@/components/ui/input-field";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import { CRITERES_MOT_DE_PASSE, evaluerMotDePasse, type NiveauMotDePasse } from "../schemas";

/** Champ de mot de passe avec le bouton « œil » qui affiche ou masque la saisie. */
export function ChampMotDePasse(
  props: Omit<ComponentProps<typeof InputField>, "type" | "rightItem">,
) {
  const [visible, setVisible] = useState(false);
  return (
    <InputField
      {...props}
      type={visible ? "text" : "password"}
      rightItem={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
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
  { valeur: number; ton: "danger" | "warning" | "success"; libelle: string; texte: string }
> = {
  faible: { valeur: 30, ton: "danger", libelle: "Faible", texte: "text-status-danger" },
  moyen: { valeur: 60, ton: "warning", libelle: "Moyen", texte: "text-badge-orange" },
  robuste: { valeur: 100, ton: "success", libelle: "Robuste", texte: "text-status-success" },
};

/** Jauge de robustesse et critères cochés au fil de la saisie (aide, l'API reste seule juge). */
export function JaugeMotDePasse({ motDePasse }: { motDePasse: string }) {
  const { niveau, criteres } = evaluerMotDePasse(motDePasse);
  const jauge = niveau === "vide" ? undefined : JAUGE[niveau];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Progress
          value={jauge?.valeur ?? 0}
          tone={jauge?.ton ?? "brand"}
          aria-label="Robustesse du mot de passe"
          className="flex-1"
        />
        <span
          className={cn("min-w-14 text-right text-xs", jauge?.texte ?? "text-fg-quaternary")}
          aria-live="polite"
        >
          {jauge?.libelle ?? ""}
        </span>
      </div>
      <ul className="flex flex-col gap-1.5" aria-label="Règles du mot de passe">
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
              {c.libelle}
              <span className="sr-only">{ok ? " : respecté" : " : à respecter"}</span>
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
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { niveau } = evaluerMotDePasse(motDePasse);
  const differents = confirmation.length > 0 && confirmation !== motDePasse;
  const pret = niveau === "robuste" && confirmation === motDePasse;

  return (
    <>
      <div className="flex flex-col gap-3">
        <ChampMotDePasse
          label="Nouveau mot de passe"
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
        label="Confirmer le mot de passe"
        name="confirmation"
        autoComplete="new-password"
        placeholder="Saisissez-le une seconde fois"
        required
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
        error={differents ? "Les deux mots de passe ne correspondent pas." : erreurs?.confirmation}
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
