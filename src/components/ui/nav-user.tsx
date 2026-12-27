"use client";

import * as React from "react";
import { ChevronsUpDownIcon, LogOutIcon, MoonIcon, UserIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Libellés du menu ; français par défaut, traduits par l'application (décision 0018 du client web). */
type NavUserLabels = { profile: string; theme: string; logout: string };

const LABELS_PAR_DEFAUT: NavUserLabels = {
  profile: "Mon profil",
  theme: "Changer de thème",
  logout: "Se déconnecter",
};

const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/** Utilisateur connecté + menu (profil, thème, déconnexion) ; dans la barre latérale ou la barre supérieure. */
function NavUser({
  name,
  role,
  email,
  avatar,
  onProfile,
  onToggleTheme,
  onLogout,
  compact,
  inverse,
  labels = LABELS_PAR_DEFAUT,
  className,
}: {
  name: string;
  role: string;
  email?: string;
  avatar?: string;
  onProfile?: () => void;
  onToggleTheme?: () => void;
  onLogout?: () => void;
  compact?: boolean;
  inverse?: boolean;
  labels?: NavUserLabels;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex cursor-pointer items-center gap-2 rounded-(--radius-row) p-1.5 text-left outline-none transition-colors focus-visible:shadow-(--shadow-focus)",
          inverse ? "text-white hover:bg-white/10" : "hover:bg-black/6 dark:hover:bg-white/8",
          !compact && "w-full",
          className,
        )}
      >
        <Avatar size="sm">
          {avatar ? <AvatarImage src={avatar} alt="" /> : null}
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </Avatar>
        <div className={cn("min-w-0 flex-1 text-xs", compact && "hidden sm:block")}>
          <p className="truncate font-medium">{name}</p>
          <p className={cn("truncate", inverse ? "text-white/80" : "text-fg-tertiary")}>{role}</p>
        </div>
        <ChevronsUpDownIcon className={cn("size-4 shrink-0", inverse ? "text-white/70" : "text-fg-tertiary")} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium text-fg-primary">{name}</p>
          <p className="text-xs text-fg-tertiary">{email ?? role}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {onProfile ? <DropdownMenuItem onSelect={onProfile}><UserIcon />{labels.profile}</DropdownMenuItem> : null}
        {onToggleTheme ? <DropdownMenuItem onSelect={onToggleTheme}><MoonIcon />{labels.theme}</DropdownMenuItem> : null}
        {onLogout ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={onLogout}><LogOutIcon />{labels.logout}</DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { NavUser };
