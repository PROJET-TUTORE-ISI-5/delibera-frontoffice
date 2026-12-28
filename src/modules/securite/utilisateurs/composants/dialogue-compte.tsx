"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import type { TraducteurLibre } from "@/i18n/cles";
import { useResolveurZod } from "@/i18n/resolveur-zod";

import { enregistrerCompte } from "../actions";
import { versValeursAffectation } from "../affectations";
import { depuisIso, versIso } from "../dates";
import { libelleTypePerimetre, TYPES_PERIMETRE } from "../libelles";
import { affectationVide, schemaCompte, type ValeursCompte } from "../schemas";
import type { CompteDetail, OptionsAffectation, TypePerimetre } from "../types";

type Sortie = z.output<typeof schemaCompte>;

function valeursInitiales(compte: CompteDetail | undefined, aujourdhui: string): ValeursCompte {
  if (!compte) {
    return { prenom: "", nom: "", email: "", affectations: [affectationVide(aujourdhui)] };
  }
  return {
    prenom: compte.prenom,
    nom: compte.nom,
    email: compte.email,
    affectations: compte.affectations.map(versValeursAffectation),
  };
}

/**
 * CU12 – « Nouvel utilisateur » et « Modifier le compte » (maquette « Utilisateurs – nouvel
 * utilisateur »). Monté seulement quand il est ouvert : chaque ouverture repart des valeurs du compte.
 */
export function DialogueCompte({
  compte,
  options,
  onFermer,
}: {
  /** Fiche du compte (avec ses affectations) ; absente pour une création. */
  compte?: CompteDetail;
  options: OptionsAffectation;
  onFermer: () => void;
}) {
  const t = useTranslations("securite.utilisateurs.dialogue");
  const tCommun = useTranslations("commun");
  const tFiche = useTranslations("securite.utilisateurs.fiche");
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursCompte, unknown, Sortie>({
    resolver: useResolveurZod(schemaCompte),
    defaultValues: valeursInitiales(compte, versIso(new Date())),
  });
  const { fields, append, remove } = useFieldArray({
    control: formulaire.control,
    name: "affectations",
  });
  const creation = !compte;
  // Compte partagé avec une autre école ou invité : seuls les rôles se modifient ici (0044).
  const identiteFigee =
    !!compte && (compte.partage === true || compte.statut === "INVITATION_ENVOYEE");

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerCompte(compte?.id ?? null, valeurs);
      if (!resultat.ok) {
        // Champs simples (email) ou d'une ligne de rôle (affectations.1.perimetreId).
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as Parameters<typeof formulaire.setError>[0], { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      const nom = `${valeurs.prenom} ${valeurs.nom}`;
      if (resultat.invitation) {
        toast.success(t("invite", { nom }), {
          description: t("inviteDetail", { email: valeurs.email }),
        });
      } else {
        toast.success(creation ? t("cree", { nom }) : t("modifie"), {
          description: creation ? t("creeDetail", { email: valeurs.email }) : t("modifieDetail"),
        });
      }
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{creation ? t("titreCreation") : t("titreModification")}</DialogTitle>
          <DialogDescription>
            {creation
              ? t("descriptionCreation")
              : t("descriptionModification", { nom: `${compte.prenom} ${compte.nom}` })}
          </DialogDescription>
        </DialogHeader>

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

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                control={formulaire.control}
                name="prenom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t("prenom")}</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="off"
                        autoFocus={!identiteFigee}
                        disabled={identiteFigee}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={formulaire.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t("nom")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" disabled={identiteFigee} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {identiteFigee ? (
              <p className="-mt-2 text-xs text-fg-tertiary">{tFiche("partage")}</p>
            ) : null}
            <FormField
              control={formulaire.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("email")}</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="off" disabled={!creation} {...field} />
                  </FormControl>
                  <FormDescription>
                    {creation ? t("emailAideCreation") : t("emailAideModification")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-fg-primary">{t("roles")}</legend>
              <p className="-mt-1 text-xs text-fg-tertiary">{t("rolesAide")}</p>
              {fields.map((champ, index) => (
                <LigneAffectation
                  key={champ.id}
                  index={index}
                  control={formulaire.control}
                  options={options}
                  onRetirer={() => remove(index)}
                />
              ))}
              <Button
                type="button"
                variant="dashed"
                className="self-start"
                onClick={() => append(affectationVide(versIso(new Date())))}
              >
                <Plus />
                {t("ajouterRole")}
              </Button>
            </fieldset>

            <Alert variant="info" role="note">
              <AlertTitle>{t("juryTitre")}</AlertTitle>
              <AlertDescription>{t("juryDetail")}</AlertDescription>
            </Alert>

            <DialogFooter className="items-center sm:justify-between">
              {creation ? <p className="text-xs text-fg-tertiary">{t("lienAide")}</p> : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                  {tCommun("annuler")}
                </Button>
                <Button type="submit" variant="primary" loading={enCours}>
                  {creation ? t("creer") : tCommun("enregistrer")}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function LigneAffectation({
  index,
  control,
  options,
  onRetirer,
}: {
  index: number;
  control: Control<ValeursCompte, unknown, Sortie>;
  options: OptionsAffectation;
  onRetirer: () => void;
}) {
  const t = useTranslations("securite.utilisateurs.dialogue");
  const libre = useTranslations() as unknown as TraducteurLibre;
  const numero = index + 1;
  const type = useWatch({ control, name: `affectations.${index}.typePerimetre` });
  const perimetres = options.perimetres.filter((p) => p.type === type);

  return (
    <div className="flex flex-col gap-2.5 rounded-(--radius-row) border border-border-subtle bg-bg-inset p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-fg-secondary">{t("role", { numero })}</span>
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          aria-label={t("retirerRole", { numero })}
          onClick={onRetirer}
        >
          <X />
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-[1.3fr_0.8fr_1.3fr]">
        <FormField
          control={control}
          name={`affectations.${index}.roleId`}
          render={({ field }) => (
            <FormItem>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger aria-label={t("role", { numero })}>
                    <SelectValue placeholder={t("choisirRole")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {options.roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.libelle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`affectations.${index}.typePerimetre`}
          render={({ field }) => (
            <FormItem>
              <Select value={field.value} onValueChange={(v) => field.onChange(v as TypePerimetre)}>
                <FormControl>
                  <SelectTrigger aria-label={t("typePerimetre", { numero })}>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {TYPES_PERIMETRE.map((tp) => (
                    <SelectItem key={tp} value={tp}>
                      {libelleTypePerimetre(libre, tp)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`affectations.${index}.perimetreId`}
          render={({ field }) =>
            type === "ECOLE" ? (
              <FormItem>
                <Input value={options.ecole} disabled aria-label={t("perimetre", { numero })} />
              </FormItem>
            ) : (
              <FormItem>
                <Select
                  value={perimetres.some((p) => String(p.id) === field.value) ? field.value : ""}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger aria-label={t("perimetre", { numero })}>
                      <SelectValue
                        placeholder={type === "CYCLE" ? t("choisirCycle") : t("choisirNiveau")}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>{type === "CYCLE" ? t("cycles") : t("niveaux")}</SelectLabel>
                      {perimetres.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.libelle}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )
          }
        />
      </div>
      <div className="grid grid-cols-[auto_1fr_auto_1fr] items-start gap-2">
        <span className="pt-2 text-sm text-fg-tertiary">{t("du")}</span>
        <FormField
          control={control}
          name={`affectations.${index}.debut`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <DateField
                  aria-label={t("debut", { numero })}
                  value={depuisIso(field.value)}
                  onValueChange={(d) => field.onChange(versIso(d))}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <span className="pt-2 text-sm text-fg-tertiary">{t("au")}</span>
        <FormField
          control={control}
          name={`affectations.${index}.fin`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <DateField
                  aria-label={t("fin", { numero })}
                  placeholder={t("sansFin")}
                  value={depuisIso(field.value)}
                  onValueChange={(d) => field.onChange(versIso(d))}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}
