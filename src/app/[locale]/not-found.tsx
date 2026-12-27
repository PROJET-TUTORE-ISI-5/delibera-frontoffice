import { SearchX } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LinearBackground } from "@/components/ui/linear-background";
import { ROUTES } from "@/lib/routes";

export default function PageIntrouvable() {
  const t = useTranslations("erreurs");
  return (
    <LinearBackground className="flex min-h-svh items-center justify-center px-4">
      <EmptyState
        className="bg-bg-surface"
        icon={<SearchX />}
        title={t("pageIntrouvable")}
        description={t("pageIntrouvableDetail")}
        action={
          <Link href={ROUTES.accueil} className={buttonVariants({ variant: "primary" })}>
            {t("retourTableauDeBord")}
          </Link>
        }
      />
    </LinearBackground>
  );
}
