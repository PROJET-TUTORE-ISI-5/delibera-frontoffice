"use client";

import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("securite.monCompte.motDePasse");
  const [ouvert, setOuvert] = useState(false);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <KeyRound aria-hidden />
          {t("changer")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        {ouvert ? (
          <FormulaireMotDePasse
            onTermine={() => {
              setOuvert(false);
              toast.success(t("modifie"), { description: t("modifieDetail") });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function FormulaireMotDePasse({ onTermine }: { onTermine: () => void }) {
  const t = useTranslations();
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
        <DialogTitle>{t("securite.monCompte.motDePasse.changer")}</DialogTitle>
        <DialogDescription>{t("securite.monCompte.motDePasse.description")}</DialogDescription>
      </DialogHeader>
      <MessageFormulaire message={etat.message} />
      <ChampMotDePasse
        label={t("securite.monCompte.motDePasse.actuel")}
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
        libelleBouton={t("commun.enregistrer")}
        pied={(pret) => (
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {t("commun.annuler")}
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="primary"
              loading={enCours}
              disabled={!pret || actuel === "" || enCours}
            >
              {t("commun.enregistrer")}
            </Button>
          </DialogFooter>
        )}
      />
    </form>
  );
}
