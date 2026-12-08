"use client";

import { KeyRound } from "lucide-react";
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
import { toast } from "@/components/ui/toast";

import { ChampMotDePasse, ChampsNouveauMotDePasse } from "../../composants/champs-mot-de-passe";
import { changerMonMotDePasse, type EtatMonCompte } from "../actions";

/**
 * « Changer le mot de passe » (maquette « Mon compte – changer le mot de passe ») : mot de passe
 * actuel, nouveau avec sa robustesse et ses règles, confirmation. « Enregistrer » reste désactivé
 * tant que le formulaire n'est pas complet ; l'API reste juge (PUT /moi/mot-de-passe).
 */
export function DialogueMotDePasse() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <KeyRound aria-hidden />
          Changer le mot de passe
        </Button>
      </DialogTrigger>
      <DialogContent>
        {ouvert ? (
          <FormulaireMotDePasse
            onTermine={() => {
              setOuvert(false);
              toast.success("Mot de passe modifié", {
                description: "Vos autres sessions ont été fermées ; celle-ci reste ouverte.",
              });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function FormulaireMotDePasse({ onTermine }: { onTermine: () => void }) {
  const [etat, setEtat] = useState<EtatMonCompte>({});
  const [actuel, setActuel] = useState("");
  const [enCours, demarrer] = useTransition();

  function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      const resultat = await changerMonMotDePasse(donnees);
      if (resultat.succes) onTermine();
      else setEtat(resultat);
    });
  }

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Changer le mot de passe</DialogTitle>
        <DialogDescription>
          Vos autres sessions seront fermées ; celle-ci reste ouverte.
        </DialogDescription>
      </DialogHeader>
      <MessageFormulaire message={etat.message} />
      <ChampMotDePasse
        label="Mot de passe actuel"
        name="motDePasseActuel"
        autoComplete="current-password"
        required
        autoFocus
        value={actuel}
        onChange={(e) => setActuel(e.target.value)}
        error={etat.erreurs?.motDePasseActuel}
      />
      <ChampsNouveauMotDePasse
        erreurs={etat.erreurs}
        libelleBouton="Enregistrer"
        pied={(pret) => (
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
              disabled={!pret || actuel === "" || enCours}
            >
              Enregistrer
            </Button>
          </DialogFooter>
        )}
      />
    </form>
  );
}
