import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { useFormatage } from "@/i18n/formatage";
import type { Formatage } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import type { AffectationResume } from "../types";
import { Mention } from "./elements";

type TexteAcces = ReturnType<typeof useTranslations<"securite.acces">>;

/** Périmètre d'une affectation, en clair (« Toute l'école », « Cycle Ingénieur · Ing 3 »). */
export function libellePerimetre(t: TexteAcces, a: AffectationResume): string {
  if (a.typePerimetre === "ECOLE") return t("perimetreEcole");
  return a.perimetre ?? (a.typePerimetre === "CYCLE" ? t("perimetreCycle") : t("perimetreNiveau"));
}

/** Période d'une affectation (« du 1er septembre 2026 au 31 août 2027 »). */
function libellePeriode(
  t: TexteAcces,
  { formaterDateLongue }: Formatage,
  a: AffectationResume,
  fuseau?: string,
): string | undefined {
  if (!a.debut) return undefined;
  const debut = formaterDateLongue(a.debut, fuseau);
  return a.fin
    ? t("periode", { debut, fin: formaterDateLongue(a.fin, fuseau) })
    : t("depuis", { debut });
}

/** Rôles attribués à la personne, avec périmètre et période, puis l'entrée dans l'espace. */
export function ListeAcces({
  affectations,
  fuseau,
}: {
  affectations: AffectationResume[];
  fuseau?: string;
}) {
  const t = useTranslations("securite.acces");
  const formatage = useFormatage();
  return (
    <div className="flex flex-col gap-4">
      {affectations.length === 0 ? (
        <p className="rounded-(--radius-row) bg-bg-surface p-4 text-sm text-fg-secondary shadow-(--shadow-card)">
          {t("aucunRole")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {affectations.map((a, i) => {
            const periode = libellePeriode(t, formatage, a, fuseau);
            return (
              <li
                key={`${a.role}-${i}`}
                className="flex items-start gap-3 rounded-(--radius-row) bg-bg-surface p-4 shadow-(--shadow-card)"
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden />
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-medium text-fg-primary">{a.role}</p>
                  <p className="text-sm text-fg-ink">{libellePerimetre(t, a)}</p>
                  {periode ? <p className="text-xs text-fg-tertiary">{periode}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Mention>{t("jury")}</Mention>
      <Link href={ROUTES.accueil} className={buttonVariants({ variant: "primary" })}>
        {t("acceder")}
      </Link>
    </div>
  );
}
