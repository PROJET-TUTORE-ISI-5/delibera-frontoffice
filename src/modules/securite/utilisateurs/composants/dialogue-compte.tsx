"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useTransition } from "react";
import { useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Label } from "@/components/ui/label";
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

import { enregistrerCompte } from "../actions";
import { depuisIso, versIso } from "../dates";
import { TYPES_PERIMETRE } from "../libelles";
import { affectationVide, schemaCompte, type ValeursCompte } from "../schemas";
import type { CompteResume, OptionsAffectation, TypePerimetre } from "../types";

type Sortie = z.output<typeof schemaCompte>;

function valeursInitiales(compte: CompteResume | undefined, aujourdhui: string): ValeursCompte {
  if (!compte) {
    return {
      prenom: "",
      nom: "",
      email: "",
      affectations: [affectationVide(aujourdhui)],
      envoyerLien: true,
    };
  }
  return {
    prenom: compte.prenom,
    nom: compte.nom,
    email: compte.email,
    affectations: compte.affectations.map((a) => ({
      roleId: String(a.roleId),
      typePerimetre: a.typePerimetre,
      perimetreId: a.perimetreId === undefined ? "" : String(a.perimetreId),
      debut: a.debut,
      fin: a.fin ?? "",
    })),
    envoyerLien: false,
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
  /** Absent pour une création. */
  compte?: CompteResume;
  options: OptionsAffectation;
  onFermer: () => void;
}) {
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursCompte, unknown, Sortie>({
    resolver: zodResolver(schemaCompte),
    defaultValues: valeursInitiales(compte, versIso(new Date())),
  });
  const { fields, append, remove } = useFieldArray({
    control: formulaire.control,
    name: "affectations",
  });
  const creation = !compte;

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerCompte(compte?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursCompte, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation ? `Compte de ${valeurs.prenom} ${valeurs.nom} créé` : "Compte modifié",
        {
          description: creation
            ? valeurs.envoyerLien
              ? `Un lien d’activation valable 72 h a été envoyé à ${valeurs.email}.`
              : "Le compte attend son activation : envoyez le lien depuis le menu du compte."
            : "Les rôles et le nom sont à jour. L’action est inscrite au journal d’audit.",
        },
      );
      onFermer();
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{creation ? "Nouvel utilisateur" : "Modifier le compte"}</DialogTitle>
          <DialogDescription>
            {creation
              ? "Le compte est créé en attente d’activation : un lien est envoyé à l’adresse saisie."
              : `${compte.prenom} ${compte.nom} · les modifications sont inscrites au journal d’audit.`}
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
                    <FormLabel required>Prénom</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" autoFocus {...field} />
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
                    <FormLabel required>Nom</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={formulaire.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Adresse e-mail</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="off" disabled={!creation} {...field} />
                  </FormControl>
                  <FormDescription>
                    {creation
                      ? "Le lien d’activation est envoyé à cette adresse ; elle sert d’identifiant de connexion."
                      : "L’adresse sert d’identifiant de connexion : elle ne se modifie pas ici."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-fg-primary">Rôles et périmètres</legend>
              <p className="-mt-1 text-xs text-fg-tertiary">
                Un ou plusieurs rôles ; chacun s’applique à un périmètre et pour une période.
              </p>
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
                Ajouter un rôle
              </Button>
            </fieldset>

            <Alert variant="info" role="note">
              <AlertTitle>Membre et président du jury</AlertTitle>
              <AlertDescription>
                Ces rôles ne s’attribuent pas ici : ils sont donnés pour une délibération, dans la
                composition de son jury.
              </AlertDescription>
            </Alert>

            <DialogFooter className="items-center sm:justify-between">
              {creation ? (
                <FormField
                  control={formulaire.control}
                  name="envoyerLien"
                  render={({ field }) => (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="envoyer-lien"
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                      <Label htmlFor="envoyer-lien">Envoyer le lien d’activation maintenant</Label>
                    </div>
                  )}
                />
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" loading={enCours}>
                  {creation ? "Créer le compte" : "Enregistrer"}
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
  const type = useWatch({ control, name: `affectations.${index}.typePerimetre` });
  const perimetres = options.perimetres.filter((p) => p.type === type);

  return (
    <div className="flex flex-col gap-2.5 rounded-(--radius-row) border border-border-subtle bg-bg-inset p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-fg-secondary">Rôle {index + 1}</span>
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          aria-label={`Retirer le rôle ${index + 1}`}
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
                  <SelectTrigger aria-label={`Rôle ${index + 1}`}>
                    <SelectValue placeholder="Choisir un rôle" />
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
                  <SelectTrigger aria-label={`Type de périmètre du rôle ${index + 1}`}>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {(Object.keys(TYPES_PERIMETRE) as TypePerimetre[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {TYPES_PERIMETRE[t]}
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
                <Input
                  value={options.ecole}
                  disabled
                  aria-label={`Périmètre du rôle ${index + 1}`}
                />
              </FormItem>
            ) : (
              <FormItem>
                <Select
                  value={perimetres.some((p) => String(p.id) === field.value) ? field.value : ""}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger aria-label={`Périmètre du rôle ${index + 1}`}>
                      <SelectValue
                        placeholder={type === "CYCLE" ? "Choisir un cycle" : "Choisir un niveau"}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>{type === "CYCLE" ? "Cycles" : "Niveaux"}</SelectLabel>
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
        <span className="pt-2 text-sm text-fg-tertiary">Du</span>
        <FormField
          control={control}
          name={`affectations.${index}.debut`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <DateField
                  aria-label={`Début du rôle ${index + 1}`}
                  value={depuisIso(field.value)}
                  onValueChange={(d) => field.onChange(versIso(d))}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <span className="pt-2 text-sm text-fg-tertiary">au</span>
        <FormField
          control={control}
          name={`affectations.${index}.fin`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <DateField
                  aria-label={`Fin du rôle ${index + 1} (facultative)`}
                  placeholder="Sans fin"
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
