"use client";

import { RefreshCw, ShieldPlus } from "lucide-react";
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
import { FieldDescription } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";

import { SaisieCode } from "../../composants/ecran-code";
import { NouvelleApplication } from "../../composants/ecran-enrolement";
import {
  confirmerChangementApplication,
  demarrerActivationApplication,
  demarrerChangementApplication,
  type EtatMonCompte,
  type EtatNouvelleApplication,
} from "../actions";

/**
 * « Changer d'application » (nouveau téléphone, SPEC.md § 3.3 bis) : un code de l'application
 * actuelle (POST /moi/application-authentification), puis le QR code et un code de la nouvelle
 * (POST /moi/application-authentification/confirmation). L'ancienne reste seule valable jusqu'à
 * la confirmation : fermer la boîte en cours de route ne change rien.
 */
export function DialogueApplication({
  activation = false,
}: {
  /** Compte sans application : « Activer » (décision 0038 de l'API), sans code préalable. */
  activation?: boolean;
}) {
  const t = useTranslations("securite.monCompte.application");
  const [ouvert, setOuvert] = useState(false);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          {activation ? <ShieldPlus aria-hidden /> : <RefreshCw aria-hidden />}
          {activation ? t("activer") : t("changer")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        {ouvert && activation ? (
          <ParcoursActivationApplication
            onTermine={() => {
              setOuvert(false);
              toast.success(t("enregistree"), { description: t("enregistreeDetail") });
            }}
          />
        ) : ouvert ? (
          <ParcoursChangementApplication
            onTermine={() => {
              setOuvert(false);
              toast.success(t("nouvelleEnregistree"), {
                description: t("nouvelleEnregistreeDetail"),
              });
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * « Activer une application » (décision 0038 de l'API) : QR code tout de suite (POST
 * /moi/application-authentification/activation), puis un code de l'application la confirme.
 * Ensuite, son code remplace le code reçu par e-mail à la connexion.
 */
export function ParcoursActivationApplication({ onTermine }: { onTermine: () => void }) {
  const t = useTranslations();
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
        const resultat = await demarrerActivationApplication();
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
        <DialogTitle>{t("securite.monCompte.application.activerTitre")}</DialogTitle>
        <DialogDescription>
          {nouvelle
            ? t("securite.monCompte.application.activerScanner")
            : t("securite.monCompte.application.activerAide")}
        </DialogDescription>
      </DialogHeader>
      <MessageFormulaire message={etat.message} />
      {nouvelle ? (
        <>
          <NouvelleApplication enrolement={nouvelle.enrolement} qrCode={nouvelle.qrCode} />
          <div className="flex flex-col gap-1.5">
            <SaisieCode
              libelle={t("securite.enrolement.codeAffiche")}
              valeur={code}
              onChange={setCode}
              erreur={code.length === 0 ? etat.erreurs?.code : undefined}
              autoFocus
            />
            {etat.erreurs?.code ? null : (
              <FieldDescription>{t("securite.enrolement.codeChange")}</FieldDescription>
            )}
          </div>
        </>
      ) : null}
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
          disabled={(nouvelle !== undefined && code.length !== 6) || enCours}
        >
          {nouvelle
            ? t("securite.monCompte.application.enregistrerApplication")
            : t("securite.monCompte.application.afficherQr")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ParcoursChangementApplication({ onTermine }: { onTermine: () => void }) {
  const t = useTranslations();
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
        <DialogTitle>{t("securite.monCompte.application.changer")}</DialogTitle>
        <DialogDescription>
          {nouvelle
            ? t("securite.monCompte.application.changerScanner")
            : t("securite.monCompte.application.changerAide")}
        </DialogDescription>
      </DialogHeader>
      <Stepper
        steps={[
          { title: t("securite.monCompte.application.etapeActuelle") },
          { title: t("securite.monCompte.application.etapeNouvelle") },
        ]}
        current={nouvelle ? 1 : 0}
        aria-label={t("securite.monCompte.application.etapes")}
      />
      <MessageFormulaire message={etat.message} />
      {nouvelle ? (
        <NouvelleApplication enrolement={nouvelle.enrolement} qrCode={nouvelle.qrCode} />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <SaisieCode
          key={nouvelle ? "nouvelle" : "actuelle"}
          libelle={
            nouvelle
              ? t("securite.monCompte.application.codeNouvelle")
              : t("securite.monCompte.application.codeActuelle")
          }
          valeur={code}
          onChange={setCode}
          erreur={code.length === 0 ? etat.erreurs?.code : undefined}
          autoFocus
        />
        {etat.erreurs?.code ? null : (
          <FieldDescription>{t("securite.enrolement.codeChange")}</FieldDescription>
        )}
      </div>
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
          disabled={code.length !== 6 || enCours}
        >
          {nouvelle
            ? t("securite.monCompte.application.enregistrerNouvelle")
            : t("commun.continuer")}
        </Button>
      </DialogFooter>
    </form>
  );
}
