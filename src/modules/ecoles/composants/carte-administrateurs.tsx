"use client";

import { Mail, Pencil, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { List, ListItem } from "@/components/ui/list-item";
import { toast } from "@/components/ui/toast";
import { useFormatage } from "@/i18n/formatage";
import { useTexte } from "@/i18n/texte";

import { renvoyerLienAdministrateur } from "../actions";
import { STATUT_COMPTE } from "../libelles";
import type { Administrateur, Ecole } from "../types";
import { DialogueAdministrateur } from "./dialogue-administrateur";

/**
 * Décision 0045 – administrateurs de l'école dans la fiche de la console. On peut en inviter un
 * de plus à tout moment. Tant qu'un administrateur n'a pas rejoint l'école (compte jamais activé,
 * invitation non acceptée), on peut le remplacer (mauvaise adresse) ou lui renvoyer son lien.
 */
export function CarteAdministrateurs({
  ecole,
  administrateurs,
}: {
  ecole: Ecole;
  administrateurs: readonly Administrateur[];
}) {
  const t = useTranslations("ecoles.ecrans");
  const texte = useTexte();
  const { formaterDateHeure } = useFormatage();
  const [dialogue, setDialogue] = useState<{ remplace?: Administrateur } | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState<number | null>(null);
  const [, demarrer] = useTransition();

  function renvoyer(administrateur: Administrateur) {
    setEnvoiEnCours(administrateur.id);
    demarrer(async () => {
      const resultat = await renvoyerLienAdministrateur(ecole.id, administrateur.id);
      setEnvoiEnCours(null);
      if (!resultat.ok) {
        toast.error(resultat.message);
        return;
      }
      toast.success(t("lienRenvoye", { email: administrateur.email }), {
        description: t("lienAncienSansEffet"),
      });
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("administrateursEcole")}</CardTitle>
        <CardDescription>{t("administrateursDescription")}</CardDescription>
        <CardAction>
          <Button variant="secondary" size="sm" onClick={() => setDialogue({})}>
            <UserPlus aria-hidden />
            {t("inviterAdministrateur")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {administrateurs.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border-divider">
            {administrateurs.map((a) => {
              const nom = `${a.prenom} ${a.nom}`;
              return (
                <li key={a.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg-primary">{nom}</p>
                      <p className="truncate text-xs text-fg-tertiary">{a.email}</p>
                    </div>
                    <Badge variant={a.enAttente ? "orange" : "neutral"}>
                      {texte(STATUT_COMPTE[a.statut] ?? a.statut)}
                    </Badge>
                  </div>
                  {a.enAttente ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={t("remplacerNom", { nom })}
                        onClick={() => setDialogue({ remplace: a })}
                      >
                        <Pencil aria-hidden />
                        {t("remplacer")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("renvoyerLienNom", { nom })}
                        loading={envoiEnCours === a.id}
                        disabled={envoiEnCours !== null}
                        onClick={() => renvoyer(a)}
                      >
                        <Mail aria-hidden />
                        {t("renvoyerLien")}
                      </Button>
                    </div>
                  ) : (
                    <List>
                      <ListItem
                        label={t("derniereConnexion")}
                        value={
                          a.derniereConnexion
                            ? formaterDateHeure(a.derniereConnexion, ecole.fuseauHoraire)
                            : t("jamais")
                        }
                      />
                      <ListItem
                        label={t("applicationAuthentification")}
                        value={a.applicationEnregistree ? t("enregistree") : t("nonEnregistree")}
                      />
                    </List>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-fg-tertiary">{t("aucunCompteEcole")}</p>
        )}
      </CardContent>

      {dialogue ? (
        <DialogueAdministrateur
          ecole={ecole}
          remplace={dialogue.remplace}
          onFermer={() => setDialogue(null)}
        />
      ) : null}
    </Card>
  );
}
