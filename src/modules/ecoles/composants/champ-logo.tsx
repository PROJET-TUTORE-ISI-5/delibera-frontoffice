"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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

/** Logo déposé, ou le sigle sur fond de couleur (repli de la maquette). */
export function ApercuLogo({
  logo,
  sigle,
  ecoleId,
  version,
  className,
}: {
  logo: boolean;
  sigle: string;
  ecoleId?: number;
  version?: number;
  className?: string;
}) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- image servie par le relais, avec la session
      <img
        src={urlLogo(ecoleId, version)}
        alt={`Logo de ${sigle}`}
        className={cn(
          "size-12 shrink-0 rounded-(--radius-row) border border-border-subtle bg-white object-contain",
          className,
        )}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-(--radius-row) bg-brand-blue text-xs font-semibold text-white",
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
        setErreur(resultat.message);
        return;
      }
      appliquer(true);
      toast.success(logo ? "Logo remplacé" : "Logo déposé", {
        description: "Il figure dans la barre supérieure, les documents et les e-mails.",
      });
    });
  }

  function retirer() {
    setConfirmation(false);
    demarrer(async () => {
      const resultat = await retirerLogo(ecoleId);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      appliquer(false);
      toast.success("Logo retiré", { description: "Le sigle le remplace." });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ApercuLogo logo={logo} sigle={sigle} ecoleId={ecoleId} version={version} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs text-fg-tertiary">
          <span className="text-sm font-medium text-fg-primary">
            {logo ? "Logo déposé" : "Aucun logo : le sigle est affiché"}
          </span>
          PNG ou SVG carré, 1 Mo au plus.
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
            Retirer
          </Button>
        ) : null}
      </div>
      <FileField
        id={id}
        accept=".png,.svg"
        maxSizeMb={1}
        value={[]}
        onChange={deposer}
        disabled={enCours}
        title={
          enCours
            ? "Envoi du logo…"
            : logo
              ? "Glissez un autre logo ici ou cliquez pour le remplacer"
              : "Glissez le logo ici ou cliquez pour parcourir"
        }
        hint="Le fichier est contrôlé, puis enregistré aussitôt."
      />
      {erreur ? (
        <Alert variant="danger" role="alert">
          <AlertDescription>{erreur} Le logo actuel reste en place.</AlertDescription>
        </Alert>
      ) : null}

      <AlertDialog open={confirmation} onOpenChange={setConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer le logo ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le sigle {sigle} le remplace dans la barre supérieure, les nouveaux documents et les
              e-mails. Les documents déjà générés gardent leur logo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={retirer}>Retirer le logo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
