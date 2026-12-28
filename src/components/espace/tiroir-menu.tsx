"use client";

import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { FournisseurModeMenu } from "./element-menu";

/**
 * Sous 1 024 px (tablette en portrait), la barre latérale laisse place à un tiroir ouvert par le
 * bouton « Menu » de la barre supérieure. Il se ferme quand on suit un lien.
 */
export function TiroirMenu({ children }: { children: React.ReactNode }) {
  const t = useTranslations("navigation");
  const [ouvert, setOuvert] = useState(false);
  return (
    <Sheet open={ouvert} onOpenChange={setOuvert}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-white hover:bg-white/15 hover:text-white lg:hidden"
        >
          <MenuIcon aria-hidden />
          {t("menu")}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-2 p-0 sm:max-w-72">
        <SheetHeader className="px-4 pt-4">
          <SheetTitle>{t("menu")}</SheetTitle>
          <SheetDescription className="sr-only">{t("pagesDelibera")}</SheetDescription>
        </SheetHeader>
        <nav
          aria-label={t("menuPrincipal")}
          className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 pb-4"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) setOuvert(false);
          }}
        >
          <FournisseurModeMenu mode="tiroir">{children}</FournisseurModeMenu>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
