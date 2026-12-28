"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Copie une valeur dans le presse-papiers (matricule, lien du PV) et confirme pendant 2 s. */
const CopyButton = withRef(function CopyButton({
  value,
  label,
  copiedLabel,
  variant = "ghost",
  size,
  className,
  onCopied,
  ...props
}: Omit<ButtonProps, "value" | "children"> & { value: string; label?: string; copiedLabel?: string; onCopied?: () => void }) {
  const t = useTranslations("ui");
  copiedLabel ??= t("copie");
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <Button
      variant={variant}
      size={size ?? (label ? "sm" : "icon")}
      aria-label={label ? undefined : copied ? copiedLabel : t("copier")}
      className={cn(!label && size === undefined && "size-8", className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          return;
        }
        setCopied(true);
        onCopied?.();
      }}
      {...props}
    >
      {copied ? <CheckIcon className="text-status-success" /> : <CopyIcon />}
      {label ? (copied ? copiedLabel : label) : null}
    </Button>
  );
});

export { CopyButton };
