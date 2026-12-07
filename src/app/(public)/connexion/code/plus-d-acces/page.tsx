import { KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { EnTeteEcran, LienRetour } from "@/modules/securite/composants/elements";
import { lireEtapeEnCours } from "@/modules/securite/serveur";

export const metadata: Metadata = { title: "Plus d’accès à votre application" };

/**
 * CU00 – l'application d'authentification est perdue (maquette « Double authentification – plus
 * d'accès à l'application ») : seul l'administrateur de l'école peut réinitialiser la double
 * authentification (CU12).
 */
export default function PagePlusDAcces() {
  return (
    <div className="flex flex-col gap-5">
      <EnTeteEcran
        titre="Plus d’accès à votre application ?"
        icone={<KeyRound />}
        ton="avertissement"
      >
        <p>
          Sans votre application d’authentification, la connexion ne peut pas aboutir. Pour votre
          sécurité, seul l’administrateur de votre école peut réinitialiser la double
          authentification.
        </p>
      </EnTeteEcran>
      <Alert variant="info">
        <AlertTitle>Comment retrouver l’accès ?</AlertTitle>
        <AlertDescription>
          Contactez l’administrateur{" "}
          <Suspense fallback="de votre école">
            <NomEcole />
          </Suspense>
          . Après avoir vérifié votre identité, il réinitialise votre double authentification : à la
          connexion suivante, vous scannerez un nouveau QR code.
        </AlertDescription>
      </Alert>
      <Link href={ROUTES.codeConnexion} className={buttonVariants({ variant: "secondary" })}>
        ← Retour au code de vérification
      </Link>
      <LienRetour />
    </div>
  );
}

async function NomEcole() {
  const etape = await lireEtapeEnCours("CODE_TOTP");
  return etape?.titulaire?.ecole ? `de ${etape.titulaire.ecole.code}` : "de votre école";
}
