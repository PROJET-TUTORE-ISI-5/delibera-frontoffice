"use client";

import {
  CheckIcon,
  ChevronsUpDownIcon,
  FileText,
  Gavel,
  ListChecks,
  LayoutDashboard,
  MessageSquareWarning,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SidebarGroup, SidebarMenu } from "@/components/ui/sidebar";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { STATUTS } from "@/modules/deliberation/libelles";
import {
  cheminApresChangement,
  deliberationDuChemin,
  type DroitsSelecteur,
  type EntreeSelecteur,
  type LienDeliberation,
  liensDeliberation,
  parAnnee,
} from "@/modules/deliberation/navigation";

import { AvecInfobulle, CLASSE_GROUPE_MENU, ElementMenu } from "./element-menu";

const ICONES: Record<LienDeliberation["cle"], LucideIcon> = {
  suivi: LayoutDashboard,
  rattrapage: RefreshCw,
  "proces-verbaux": FileText,
  reclamations: MessageSquareWarning,
  jury: Gavel,
};

/** « Ing 1 · cycle Ingénieur ». */
const libelle = (e: EntreeSelecteur) => `${e.niveauCode} · ${e.cycleLibelle}`;

/**
 * Groupe « Délibération » du menu latéral : sélecteur de la délibération de la page ouverte, puis
 * ses liens. Changer de délibération garde la page (procès-verbaux, réclamations, jury) si elle
 * existe pour l'autre délibération.
 */
export function SelecteurDeliberation({
  entrees,
  droits,
}: {
  entrees: readonly EntreeSelecteur[];
  droits: DroitsSelecteur;
}) {
  const chemin = usePathname();
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const idListe = useId();
  const [chargement, naviguer] = useTransition();
  const id = deliberationDuChemin(chemin);
  const courante = entrees.find((e) => e.id === id);
  const liens = courante ? liensDeliberation(courante, droits) : [];

  return (
    <SidebarGroup label="Délibération" className={CLASSE_GROUPE_MENU}>
      <div className="flex flex-col gap-2 px-2 pb-2 barre-reduite:px-0">
        <Popover open={ouvert} onOpenChange={setOuvert}>
          <AvecInfobulle texte={courante ? libelle(courante) : "Choisir une délibération"}>
            <PopoverTrigger asChild>
              <button
                type="button"
                role="combobox"
                aria-expanded={ouvert}
                aria-controls={idListe}
                aria-label="Choisir une délibération"
                aria-busy={chargement}
                disabled={entrees.length === 0}
                className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-surface px-2.5 text-left text-sm shadow-xs outline-none focus-visible:border-transparent focus-visible:shadow-(--shadow-focus) disabled:cursor-not-allowed disabled:text-fg-tertiary barre-reduite:size-10 barre-reduite:justify-center barre-reduite:px-0"
              >
                <ListChecks className="hidden size-4 shrink-0 barre-reduite:block" aria-hidden />
                <span
                  className={cn("truncate barre-reduite:sr-only", !courante && "text-fg-tertiary")}
                >
                  {courante
                    ? `${courante.niveauCode} · ${courante.anneeCode}`
                    : entrees.length === 0
                      ? "Aucune délibération"
                      : "Choisir une délibération"}
                </span>
                <ChevronsUpDownIcon
                  className="size-4 shrink-0 text-fg-tertiary barre-reduite:hidden"
                  aria-hidden
                />
              </button>
            </PopoverTrigger>
          </AvecInfobulle>
          <PopoverContent id={idListe} className="w-72 p-0" align="start">
            <Command>
              <CommandInput placeholder="Rechercher une délibération" />
              <CommandList>
                <CommandEmpty>Aucune délibération ne correspond.</CommandEmpty>
                {parAnnee(entrees).map((g) => (
                  <CommandGroup key={g.annee} heading={g.annee}>
                    {g.entrees.map((e) => (
                      <CommandItem
                        key={e.id}
                        value={`${libelle(e)} ${e.anneeCode} ${e.id}`}
                        onSelect={() => {
                          setOuvert(false);
                          if (e.id !== id) {
                            naviguer(() => router.push(cheminApresChangement(chemin, e.id)));
                          }
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{libelle(e)}</p>
                          <p className="truncate text-xs text-fg-tertiary">
                            {STATUTS[e.statut].libelle}
                            {e.president
                              ? " · vous présidez le jury"
                              : e.membre
                                ? " · vous siégez au jury"
                                : ""}
                          </p>
                        </div>
                        <CheckIcon
                          aria-hidden
                          className={cn(
                            "!text-brand-blue",
                            e.id === id ? "opacity-100" : "opacity-0",
                          )}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
              <p className="border-t border-border-subtle px-3 py-2 text-xs text-fg-tertiary">
                Une délibération couvre la session normale et le rattrapage. Les délibérations
                clôturées sont aussi dans{" "}
                <Link
                  href={ROUTES.deliberationsPrecedentes}
                  className="underline"
                  onClick={() => setOuvert(false)}
                >
                  Délibérations précédentes
                </Link>
                .
              </p>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
      {liens.length > 0 ? (
        <SidebarMenu aria-label={`Pages de ${courante ? libelle(courante) : ""}`}>
          {liens.map(({ cle, href, libelle: texte }) => {
            return (
              <ElementMenu
                key={href}
                href={href}
                libelle={texte}
                icone={ICONES[cle]}
                actif={chemin === href}
              />
            );
          })}
        </SidebarMenu>
      ) : null}
    </SidebarGroup>
  );
}
