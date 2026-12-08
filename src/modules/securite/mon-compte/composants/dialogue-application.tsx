"use client";

import { RefreshCw } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";

import { MessageFormulaire } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldDescription } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";

import { SaisieCode } from "../../composants/ecran-code";
import { NouvelleApplication } from "../../composants/ecran-enrolement";
import {
  confirmerChangementApplication,
  demarrerChangementApplication,
  type EtatMonCompte,
  type EtatNouvelleApplication,
} from "../actions";

const ETAPES = [{ title: "Application actuelle" }, { title: "Nouvelle application" }];

/**
 * « Changer d'application » (nouveau téléphone, SPEC.md § 3.3 bis) : un code de l'application
 * actuelle (POST /moi/application-authentification), puis le QR code et un code de la nouvelle
 * (POST /moi/application-authentification/confirmation). L'ancienne reste seule valable jusqu'à
 * la confirmation : fermer la boîte en cours de route ne change rien.
 */
export function DialogueApplication() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <RefreshCw aria-hidden />
          Changer d’application
        </Button>
      </DialogTrigger>
      <DialogContent>
        {ouvert ? (
          <ParcoursChangementApplication
            onTermine={() => {
              setOuvert(false);
              toast.success("Nouvelle application enregistrée", {
                description: "L’ancienne ne donne plus de code valable.",
              });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function ParcoursChangementApplication({ onTermine }: { onTermine: () => void }) {
  const [nouvelle, setNouvelle] = useState<EtatNouvelleApplication["nouvelle"]>();
  const [etat, setEtat] = useState<EtatMonCompte>({});
  const [code, setCode] = useState("");
  const [enCours, demarrer] = useTransition();

  function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const saisi = code;
    setCode("");
    demarrer(async () => {
      if (!nouvelle) {
        const resultat = await demarrerChangementApplication(saisi);
        setEtat(resultat);
        if (resultat.nouvelle) setNouvelle(resultat.nouvelle);
        return;
      }
      const resultat = await confirmerChangementApplication(saisi);
      if (resultat.succes) return onTermine();
      if (resultat.recommencer) setNouvelle(undefined);
      setEtat(resultat);
    });
  }

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Changer d’application</DialogTitle>
        <DialogDescription>
          {nouvelle
            ? "Scannez ce QR code avec la nouvelle application, puis saisissez le code qu’elle affiche. L’ancienne cessera alors de fonctionner."
            : "Saisissez d’abord le code affiché par votre application actuelle. Elle reste valable jusqu’à la confirmation de la nouvelle."}
        </DialogDescription>
      </DialogHeader>
      <Stepper
        steps={ETAPES}
        current={nouvelle ? 1 : 0}
        aria-label="Étapes du changement d’application"
      />
      <MessageFormulaire message={etat.message} />
      {nouvelle ? (
        <NouvelleApplication enrolement={nouvelle.enrolement} qrCode={nouvelle.qrCode} />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <SaisieCode
          key={nouvelle ? "nouvelle" : "actuelle"}
          libelle={
            nouvelle ? "Code affiché par la nouvelle application" : "Code de l’application actuelle"
          }
          valeur={code}
          onChange={setCode}
          erreur={code.length === 0 ? etat.erreurs?.code : undefined}
          autoFocus
        />
        {etat.erreurs?.code ? null : (
          <FieldDescription>Le code change toutes les 30 secondes.</FieldDescription>
        )}
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Annuler
          </Button>
        </DialogClose>
        <Button
          type="submit"
          variant="primary"
          loading={enCours}
          disabled={code.length !== 6 || enCours}
        >
          {nouvelle ? "Enregistrer la nouvelle application" : "Continuer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
