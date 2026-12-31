"use client";

import { Gavel, MessageSquareWarning, Search, UserCog, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTexte } from "@/i18n/texte";
import { NAVIGATION } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import {
  cheminDeliberation,
  cheminDossier,
  cheminReclamations,
  STATUTS,
} from "@/modules/deliberation/libelles";
import { rechercher } from "@/modules/recherche/actions";
import { contient, normaliser } from "@/modules/recherche/texte";
import {
  LONGUEUR_MAX,
  LONGUEUR_MIN,
  RESULTATS_VIDES,
  type ResultatsRecherche,
} from "@/modules/recherche/types";

/** Attente après la dernière frappe avant d'interroger l'API. */
export const DELAI_MS = 250;

/**
 * Recherche globale (Ctrl+K ou ⌘K, décision 0050 de l'API) : pages du menu, filtrées ici, et
 * étudiants, délibérations, comptes et réclamations de l'école active, filtrés par l'API selon
 * les permissions. Un compte de la plateforme (sans école) n'a que les pages.
 */
export function RechercheGlobale({ hrefs, ecole }: { hrefs: readonly string[]; ecole: boolean }) {
  const t = useTranslations("recherche");
  const tn = useTranslations("navigation");
  const texte = useTexte();
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [resultats, setResultats] = useState<ResultatsRecherche>(RESULTATS_VIDES);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Numéro de la dernière demande : une réponse plus ancienne est ignorée. */
  const derniere = useRef(0);

  useEffect(() => {
    function raccourci(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOuvert((o) => !o);
      }
    }
    document.addEventListener("keydown", raccourci);
    return () => {
      document.removeEventListener("keydown", raccourci);
      clearTimeout(minuteur.current);
    };
  }, []);

  const pages = useMemo(() => {
    const cherche = normaliser(saisie);
    return NAVIGATION.flatMap((g) => g.elements)
      .filter((e) => hrefs.includes(e.href))
      .map((e) => ({ href: e.href, libelle: tn(`elements.${e.cle}`), icone: e.icone }))
      .filter((p) => contient(cherche, p.libelle));
  }, [hrefs, saisie, tn]);

  function changerSaisie(valeur: string) {
    const v = valeur.slice(0, LONGUEUR_MAX);
    setSaisie(v);
    clearTimeout(minuteur.current);
    const numero = ++derniere.current;
    if (!ecole || v.trim().length < LONGUEUR_MIN) {
      setResultats(RESULTATS_VIDES);
      setChargement(false);
      setErreur(null);
      return;
    }
    setChargement(true);
    minuteur.current = setTimeout(() => {
      void rechercher(v).then((r) => {
        if (numero !== derniere.current) return;
        setChargement(false);
        if (r.ok) {
          setResultats(r.valeur);
          setErreur(null);
        } else {
          setResultats(RESULTATS_VIDES);
          setErreur(r.message);
        }
      });
    }, DELAI_MS);
  }

  function changerOuverture(o: boolean) {
    setOuvert(o);
    if (!o) changerSaisie("");
  }

  function aller(href: string) {
    changerOuverture(false);
    router.push(href);
  }

  const { etudiants, deliberations, comptes, reclamations } = resultats;
  const rien =
    pages.length +
      etudiants.length +
      deliberations.length +
      comptes.length +
      reclamations.length ===
    0;

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOuvert(true)}
        aria-label={t("ouvrir")}
        aria-keyshortcuts="Control+K Meta+K"
        className="gap-2 text-white hover:bg-white/10 active:bg-white/15"
      >
        <Search aria-hidden />
        <span className="hidden md:inline">{t("bouton")}</span>
        <kbd className="hidden rounded border border-white/25 px-1.5 text-[11px] font-medium text-white/80 md:inline">
          Ctrl K
        </kbd>
      </Button>
      <Dialog open={ouvert} onOpenChange={changerOuverture}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-xl" showCloseButton={false}>
          <DialogTitle className="sr-only">{t("titre")}</DialogTitle>
          <DialogDescription className="sr-only">
            {ecole ? t("description") : t("descriptionPages")}
          </DialogDescription>
          <Command shouldFilter={false} label={t("titre")}>
            <CommandInput
              value={saisie}
              onValueChange={changerSaisie}
              placeholder={ecole ? t("placeholder") : t("placeholderPages")}
              maxLength={LONGUEUR_MAX}
            />
            <CommandList className="max-h-[min(60vh,28rem)]">
              {chargement ? (
                <p role="status" className="px-3 py-2 text-xs text-fg-tertiary">
                  {t("chargement")}
                </p>
              ) : null}
              {erreur ? (
                <p role="alert" className="px-3 py-2 text-xs text-status-danger">
                  {erreur}
                </p>
              ) : null}
              {rien && !chargement ? <CommandEmpty>{t("aucun")}</CommandEmpty> : null}
              {pages.length > 0 ? (
                <CommandGroup heading={t("groupes.pages")}>
                  {pages.map(({ href, libelle, icone: Icone }) => (
                    <CommandItem key={href} value={`page-${href}`} onSelect={() => aller(href)}>
                      <Icone aria-hidden />
                      {libelle}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {etudiants.length > 0 ? (
                <CommandGroup heading={t("groupes.etudiants")}>
                  {etudiants.map((e) => (
                    <CommandItem
                      key={e.id}
                      value={`etudiant-${e.id}`}
                      disabled={e.deliberationId === null || e.situationId === null}
                      onSelect={() => {
                        if (e.deliberationId !== null && e.situationId !== null)
                          aller(cheminDossier(e.deliberationId, e.situationId));
                      }}
                    >
                      <UserRound aria-hidden />
                      <Ligne
                        titre={e.nomComplet}
                        detail={
                          e.niveauCode && e.anneeCode
                            ? `${e.matricule} · ${e.niveauCode} ${e.anneeCode}`
                            : `${e.matricule} · ${t("sansDossier")}`
                        }
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {deliberations.length > 0 ? (
                <CommandGroup heading={t("groupes.deliberations")}>
                  {deliberations.map((d) => (
                    <CommandItem
                      key={d.id}
                      value={`deliberation-${d.id}`}
                      onSelect={() => aller(cheminDeliberation(d.id))}
                    >
                      <Gavel aria-hidden />
                      <Ligne
                        titre={`${d.niveauCode} · ${d.anneeCode}`}
                        detail={`${d.cycleLibelle} · ${texte(STATUTS[d.statut].libelle)}`}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {comptes.length > 0 ? (
                <CommandGroup heading={t("groupes.comptes")}>
                  {comptes.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={`compte-${c.id}`}
                      onSelect={() => aller(`${ROUTES.utilisateurs}?compte=${c.id}`)}
                    >
                      <UserCog aria-hidden />
                      <Ligne titre={c.nomComplet} detail={c.email} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {reclamations.length > 0 ? (
                <CommandGroup heading={t("groupes.reclamations")}>
                  {reclamations.map((r) => (
                    <CommandItem
                      key={r.id}
                      value={`reclamation-${r.id}`}
                      onSelect={() => aller(cheminReclamations(r.deliberationId))}
                    >
                      <MessageSquareWarning aria-hidden />
                      <Ligne
                        titre={`${r.numero} · ${r.nomComplet}`}
                        detail={`${r.matricule} · ${r.niveauCode} ${r.anneeCode} · ${texte(
                          `deliberation.ecrans.statutsReclamation.${r.statut}`,
                        )}`}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Ligne({ titre, detail }: { titre: string; detail: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-fg-primary">{titre}</span>
      <span className="truncate text-xs text-fg-tertiary">{detail}</span>
    </span>
  );
}
