"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useTexte } from "@/i18n/texte";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FileField } from "@/components/ui/file-field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { deposerLogo, retirerLogo, urlLogo } from "../logo";

/**
 * Taille de l'aperçu : le logo a une hauteur fixe et une largeur selon ses proportions (jusqu'à
 * trois fois la hauteur, décision 0052 de l'API) ; le sigle de repli reste carré.
 */
const TAILLES = {
  6: { image: "h-6 max-w-18", sigle: "size-6" },
  8: { image: "h-8 max-w-24", sigle: "size-8" },
  10: { image: "h-10 max-w-30", sigle: "size-10" },
  12: { image: "h-12 max-w-36", sigle: "size-12" },
} as const;

/** Logo déposé, ou le sigle sur fond de couleur (repli de la maquette). */
export function ApercuLogo({
  logo,
  sigle,
  ecoleId,
  version,
  taille = 12,
  className,
}: {
  logo: boolean;
  sigle: string;
  ecoleId?: number;
  version?: number;
  taille?: keyof typeof TAILLES;
  className?: string;
}) {
  const t = useTranslations("ecoles.ecrans");
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- image servie par le relais, avec la session
      <img
        src={urlLogo(ecoleId, version)}
        alt={t("logo2", { sigle })}
        className={cn(
          "w-auto shrink-0 rounded-(--radius-row) border border-border-subtle bg-white object-contain",
          TAILLES[taille].image,
          className,
        )}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-(--radius-row) bg-brand-blue text-xs font-semibold text-white",
        TAILLES[taille].sigle,
        className,
      )}
      aria-hidden
    >
      {sigle.slice(0, 4)}
    </span>
  );
}

/**
 * Dépôt, remplacement et retrait du logo (décision 0034 de l'API) : PNG ou SVG carré, 1 Mo au
 * plus. Le fichier part dès qu'il est choisi ; l'ancien logo reste en place s'il est refusé.
 */
export function ChampLogo({
  id,
  ecoleId,
  logo: initial,
  sigle,
  onChange,
}: {
  id: string;
  /** École de la console ; absent : l'école de l'utilisateur. */
  ecoleId?: number;
  logo: boolean;
  sigle: string;
  onChange?: (logo: boolean, version: number) => void;
}) {
  const texte = useTexte();
  const t = useTranslations("ecoles.ecrans");
  const router = useRouter();
  const [logo, setLogo] = useState(initial);
  const [version, setVersion] = useState(0);
  const [erreur, setErreur] = useState<string>();
  const [confirmation, setConfirmation] = useState(false);
  const [enCours, demarrer] = useTransition();

  function appliquer(present: boolean) {
    const suivante = Date.now();
    setLogo(present);
    setVersion(suivante);
    onChange?.(present, suivante);
    router.refresh();
  }

  function deposer(fichiers: File[]) {
    const fichier = fichiers[0];
    if (!fichier) return;
    setErreur(undefined);
    demarrer(async () => {
      const resultat = await deposerLogo(fichier, ecoleId);
      if (!resultat.ok) {
        setErreur(texte(resultat.message));
        return;
      }
      appliquer(true);
      toast.success(logo ? t("logoRemplace") : t("logoDepose"), {
        description: t("ilFigureDansBarre"),
      });
    });
  }

  function retirer() {
    setConfirmation(false);
    demarrer(async () => {
      const resultat = await retirerLogo(ecoleId);
      if (!resultat.ok) {
        setErreur(texte(resultat.message));
        return;
      }
      appliquer(false);
      toast.success(t("logoRetire"), { description: t("sigleRemplace") });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ApercuLogo logo={logo} sigle={sigle} ecoleId={ecoleId} version={version} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs text-fg-tertiary">
          <span className="text-sm font-medium text-fg-primary">
            {logo ? t("logoDepose") : t("aucunLogoSigleAffiche")}
          </span>
          {t("pngOuSvgCarre")}
        </div>
        {logo ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setConfirmation(true)}
            disabled={enCours}
          >
            <Trash2 />
            {t("retirer")}
          </Button>
        ) : null}
      </div>
      <FileField
        id={id}
        accept=".png,.jpg,.jpeg,.svg"
        maxSizeMb={1}
        value={[]}
        onChange={deposer}
        disabled={enCours}
        title={enCours ? t("envoiLogo") : logo ? t("glissezAutreLogoIci") : t("glissezLogoIciOu")}
        hint={t("hintLogo")}
      />
      {erreur ? (
        <Alert variant="danger" role="alert">
          <AlertDescription>{t("logoActuelRestePlace", { erreur })}</AlertDescription>
        </Alert>
      ) : null}

      <AlertDialog open={confirmation} onOpenChange={setConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("retirerLogo")}</AlertDialogTitle>
            <AlertDialogDescription>{t("retirerLogoDetail", { sigle })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("annuler")}</AlertDialogCancel>
            <AlertDialogAction onClick={retirer}>{t("retirerLogo2")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
