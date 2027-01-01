"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";
import { traduireEntree, useTexte } from "@/i18n/texte";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileField } from "@/components/ui/file-field";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { FUSEAU_PAR_DEFAUT } from "@/lib/format";

import { creerEcole } from "../actions";
import { deposerLogo } from "../logo";
import { controlerLogo, estRefusLogo, MESSAGES_LOGO } from "../logo-controle";
import { fuseauxHoraires } from "../libelles";
import { CHAMPS_ETAPE_ECOLE, schemaNouvelleEcole, type ValeursNouvelleEcole } from "../schemas";

type Sortie = z.output<typeof schemaNouvelleEcole>;

const ETAPES = [
  {
    title: "ecoles.ecrans.etapes.ecole.titre",
    description: "ecoles.ecrans.etapes.ecole.description",
  },
  {
    title: "ecoles.ecrans.etapes.administrateur.titre",
    description: "ecoles.ecrans.etapes.administrateur.description",
  },
];

const VALEURS_INITIALES: ValeursNouvelleEcole = {
  code: "",
  nom: "",
  sigle: "",
  fuseauHoraire: FUSEAU_PAR_DEFAUT,
  doubleAuthentification: true,
  administrateur: { prenom: "", nom: "", email: "" },
};

/** Une erreur sur l'un de ces champs ramène à la première étape. */
const CHAMPS_ETAPE_1: readonly string[] = [...CHAMPS_ETAPE_ECOLE];

/**
 * CU15 – « Nouvelle école », en deux étapes (maquettes « Console de la plateforme ») : l'école,
 * puis son premier administrateur. L'étape 2 n'est accessible qu'avec une étape 1 valide ; un code
 * refusé par l'API ramène à l'étape 1. Le logo, facultatif, part juste après la création (décision
 * 0034 de l'API) : s'il est refusé, l'école reste créée et le logo s'ajoute depuis sa fiche.
 */
export function DialogueNouvelleEcole({
  onFermer,
  onCreee,
}: {
  onFermer: () => void;
  onCreee?: (id: number) => void;
}) {
  const texte = useTexte();
  const t = useTranslations("ecoles.ecrans");
  const [etape, setEtape] = useState(0);
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursNouvelleEcole, unknown, Sortie>({
    resolver: useResolveurZod(schemaNouvelleEcole),
    defaultValues: VALEURS_INITIALES,
  });
  const fuseaux = useMemo(() => fuseauxHoraires().map((f) => ({ value: f, label: f })), []);
  const [logo, setLogo] = useState<File>();
  const [erreurLogo, setErreurLogo] = useState<string>();

  async function choisirLogo(fichiers: File[]) {
    const fichier = fichiers[0];
    setLogo(undefined);
    setErreurLogo(undefined);
    if (!fichier) return;
    const controle = controlerLogo(new Uint8Array(await fichier.arrayBuffer()));
    if (estRefusLogo(controle)) setErreurLogo(texte(MESSAGES_LOGO[controle]));
    else setLogo(fichier);
  }

  async function suivant() {
    if (await formulaire.trigger([...CHAMPS_ETAPE_ECOLE])) setEtape(1);
  }

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await creerEcole(valeurs);
      if (!resultat.ok) {
        const champs = Object.entries(resultat.erreurs ?? {});
        for (const [champ, message] of champs) {
          formulaire.setError(champ as keyof ValeursNouvelleEcole, { message });
        }
        if (champs.some(([champ]) => CHAMPS_ETAPE_1.includes(champ))) setEtape(0);
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(t("ecoleCreee", { nom: valeurs.nom }), {
        description: t("lienActivationValable72", { email: valeurs.administrateur.email }),
      });
      if (logo && resultat.id !== undefined) {
        const depot = await deposerLogo(logo, resultat.id);
        if (!depot.ok) {
          toast.error(t("logoNonEnregistre"), {
            description: t("vousPourrezDeposerDepuis", { message: texte(depot.message) }),
          });
        }
      }
      if (resultat.id !== undefined) onCreee?.(resultat.id);
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("nouvelleEcole")}</DialogTitle>
          <DialogDescription>{t("ecoleCreeeActive")}</DialogDescription>
        </DialogHeader>

        <Stepper
          steps={ETAPES.map((e) => traduireEntree(texte, e))}
          current={etape}
          aria-label={t("etapesCreation")}
        />

        <Form {...formulaire}>
          <form
            onSubmit={formulaire.handleSubmit(envoyer)}
            className="flex flex-col gap-4"
            noValidate
          >
            {erreurGenerale ? (
              <Alert variant="danger" role="alert">
                <AlertDescription>{erreurGenerale}</AlertDescription>
              </Alert>
            ) : null}

            {etape === 0 ? (
              <>
                <div className="grid gap-3 sm:grid-cols-[1fr_0.8fr]">
                  <FormField
                    control={formulaire.control}
                    name="code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("code")}</FormLabel>
                        <FormControl>
                          <Input
                            autoComplete="off"
                            autoFocus
                            maxLength={20}
                            {...field}
                            onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                          />
                        </FormControl>
                        <FormDescription>
                          Unique sur la plateforme ; non modifiable.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={formulaire.control}
                    name="sigle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("sigle")}</FormLabel>
                        <FormControl>
                          <Input autoComplete="off" maxLength={12} {...field} />
                        </FormControl>
                        <FormDescription>{t("afficheCoteNomPv")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={formulaire.control}
                  name="nom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("nomEcole")}</FormLabel>
                      <FormControl>
                        <Input autoComplete="off" maxLength={150} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="logo-ecole">{t("logo")}</Label>
                  <FileField
                    id="logo-ecole"
                    accept=".png,.jpg,.jpeg,.svg"
                    maxSizeMb={1}
                    value={logo ? [logo] : []}
                    onChange={(fichiers) => void choisirLogo(fichiers)}
                    title={t("glissezLogoIciOu")}
                    hint={t("hintLogoCreation")}
                  />
                  {erreurLogo ? (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#d42422] dark:text-[#ff9d9b]"
                    >
                      {erreurLogo}
                    </p>
                  ) : null}
                </div>
                <FormField
                  control={formulaire.control}
                  name="fuseauHoraire"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel required>{t("fuseauHoraire")}</FormLabel>
                      <FormControl>
                        <Combobox
                          options={fuseaux}
                          value={field.value}
                          onValueChange={field.onChange}
                          searchPlaceholder={t("rechercherFuseau")}
                          aria-invalid={fieldState.invalid}
                        />
                      </FormControl>
                      <FormDescription>{t("ilAppliqueHorodatagesJournal")}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={formulaire.control}
                  name="doubleAuthentification"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-3 rounded-(--radius-row) border border-border-subtle p-3">
                      <div className="flex flex-col gap-0.5">
                        <FormLabel>{t("doubleAuthentification")}</FormLabel>
                        <FormDescription>
                          {t("codeApplicationAuthentificationDemande")}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    control={formulaire.control}
                    name="administrateur.prenom"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("prenom")}</FormLabel>
                        <FormControl>
                          <Input autoComplete="off" autoFocus maxLength={100} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={formulaire.control}
                    name="administrateur.nom"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t("nom")}</FormLabel>
                        <FormControl>
                          <Input autoComplete="off" maxLength={100} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={formulaire.control}
                  name="administrateur.email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("adresseEMail")}</FormLabel>
                      <FormControl>
                        <Input type="email" autoComplete="off" maxLength={254} {...field} />
                      </FormControl>
                      <FormDescription>{t("lienActivationEnvoye")}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Alert variant="info" role="note">
                  <AlertTitle>{t("roleAttribueAdministrateurEcole")}</AlertTitle>
                  <AlertDescription>{t("touteEcoleAujourdHui")}</AlertDescription>
                </Alert>
              </>
            )}

            <DialogFooter className="sm:justify-between">
              {etape === 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEtape(0)}
                  disabled={enCours}
                >
                  {t("retour")}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                  {t("annuler")}
                </Button>
                {etape === 0 ? (
                  <Button type="button" variant="primary" onClick={suivant}>
                    {t("suivant")}
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" loading={enCours}>
                    {t("creerEcole")}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
