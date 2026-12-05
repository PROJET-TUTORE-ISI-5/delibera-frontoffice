"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useActionState, useEffect, useState, useTransition } from "react";

import { BoutonEnvoi, MessageFormulaire } from "@/components/espace/formulaire";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { surSessionExpiree } from "@/lib/session/evenements";
import { connecter, deconnecter, type EtatFormulaire } from "@/modules/securite/actions";
import { ChampMotDePasse } from "@/modules/securite/composants/champs-mot-de-passe";
import { initiales } from "@/modules/securite/types";

type Props = { prenom: string; nom: string; email: string };

/**
 * CU00 – session fermée pendant le travail (inactivité de plus de 30 min, révocation) : boîte
 * « Session expirée » au-dessus de la page, pour se reconnecter et revenir à la même page
 * (maquette « Session expirée »). Ouverte par le client `api` sur un 401.
 */
export function DialogueSessionExpiree(props: Props) {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => surSessionExpiree(() => setOuvert(true)), []);
  if (!ouvert) return null;
  return (
    <Suspense fallback={null}>
      <Contenu {...props} />
    </Suspense>
  );
}

function Contenu({ prenom, nom, email }: Props) {
  const chemin = usePathname();
  const recherche = useSearchParams().toString();
  const [etat, action] = useActionState<EtatFormulaire, FormData>(connecter, {});
  const [deconnexion, demarrer] = useTransition();
  const suite = recherche ? `${chemin}?${recherche}` : chemin;
  const message = etat.ecran
    ? "Ce compte ne peut plus se connecter. Déconnectez-vous pour en savoir plus."
    : etat.message;

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        className="max-w-sm gap-5 sm:max-w-sm"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="items-center text-center">
          <Avatar>
            <AvatarFallback>{initiales(prenom, nom)}</AvatarFallback>
          </Avatar>
          <DialogTitle>Session expirée</DialogTitle>
          <DialogDescription>
            {prenom} {nom} · session fermée après une période d’inactivité. Reconnectez-vous pour
            revenir à cette page.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="suite" value={suite} />
          <MessageFormulaire message={message} />
          <ChampMotDePasse
            label="Mot de passe"
            name="motDePasse"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            autoFocus
            required
            error={etat.erreurs?.motDePasse}
          />
          <BoutonEnvoi className="w-full">Se reconnecter</BoutonEnvoi>
          <p className="text-center text-xs text-fg-tertiary">
            Si votre école l’exige, un code de vérification vous sera ensuite demandé.
          </p>
        </form>
        <Button
          variant="ghost"
          className="self-center"
          loading={deconnexion}
          onClick={() => demarrer(() => deconnecter())}
        >
          Se déconnecter
        </Button>
      </DialogContent>
    </Dialog>
  );
}
