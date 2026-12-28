import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/**
 * Bouton « Notifications » de la barre supérieure (maquette Figma, composant Topbar maître).
 * Purement visuel : `ClocheNotifications` le branche sur l'API (décision 0016) en lui passant le
 * nombre de non lues et les props du déclencheur du panneau.
 */
export function BoutonNotifications({
  aNonLu = false,
  nonLues,
  ...props
}: React.ComponentProps<typeof Button> & { aNonLu?: boolean; nonLues?: number }) {
  const t = useTranslations("notifications");
  const libelle = nonLues && nonLues > 0 ? t("nonLues", { nombre: nonLues }) : t("libelle");
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={libelle}
      className="relative text-white hover:bg-white/10 active:bg-white/15"
      {...props}
    >
      <Bell aria-hidden />
      {aNonLu ? (
        <span
          data-slot="badge-non-lu"
          aria-hidden
          className="absolute top-1.5 right-1.5 size-2 rounded-full bg-status-danger ring-2 ring-brand-blue-press"
        />
      ) : null}
    </Button>
  );
}
