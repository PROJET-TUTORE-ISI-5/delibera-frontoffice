"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { FileSpreadsheetIcon, UploadCloudIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Zone de dépôt de fichiers (import des notes Excel). Glisser-déposer ou clic ; contrôle d'extension et de taille. */
function FileField({
  accept = ".xlsx",
  multiple = false,
  maxSizeMb = 10,
  value,
  onChange,
  title,
  hint,
  disabled,
  className,
  id,
}: {
  accept?: string;
  multiple?: boolean;
  maxSizeMb?: number;
  value?: File[];
  onChange?: (files: File[]) => void;
  title?: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  const t = useTranslations("ui");
  const langue = useLocale();
  title ??= t("deposerFichier");
  const [inner, setInner] = React.useState<File[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const files = value ?? inner;
  const exts = accept.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

  const add = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const bad = incoming.find((f) => exts.length && !exts.some((e) => f.name.toLowerCase().endsWith(e)));
    if (bad) return setError(t("mauvaisFormat", { nom: bad.name, formats: accept }));
    const big = incoming.find((f) => f.size > maxSizeMb * 1024 * 1024);
    if (big) return setError(t("tropLourd", { nom: big.name, max: maxSizeMb }));
    setError(null);
    const next = multiple ? [...files, ...incoming] : incoming.slice(0, 1);
    setInner(next);
    onChange?.(next);
  };
  const remove = (i: number) => {
    const next = files.filter((_, j) => j !== i);
    setInner(next);
    onChange?.(next);
  };

  return (
    <div data-slot="file-field" className={cn("space-y-2", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-invalid={!!error || undefined}
        data-dragging={drag || undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (!disabled) add(e.dataTransfer.files);
        }}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-(--radius-card) border border-dashed border-[rgba(39,39,42,0.2)] bg-bg-surface px-6 py-8 text-center outline-none transition-colors hover:border-brand-blue/50 hover:bg-brand-blue-tint focus-visible:shadow-(--shadow-focus) aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-[#d42422] data-[dragging=true]:border-brand-blue data-[dragging=true]:bg-brand-blue-soft dark:border-white/15 dark:bg-white/5"
      >
        <span className="flex size-10 items-center justify-center rounded-(--radius-row) bg-bg-surface text-fg-tertiary shadow-(--shadow-card)">
          <UploadCloudIcon className="size-5" />
        </span>
        <p className="text-sm font-medium text-fg-primary">{title}</p>
        <p className="text-xs text-fg-tertiary">{hint ?? `${accept.replaceAll(",", ", ")} · ${maxSizeMb} Mo max.`}</p>
        <input ref={inputRef} id={id} type="file" tabIndex={-1} accept={accept} multiple={multiple} disabled={disabled} className="sr-only" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      </div>
      {error ? <p role="alert" className="text-xs font-medium text-[#d42422] dark:text-[#ff9d9b]">{error}</p> : null}
      {files.length ? (
        <ul className="space-y-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-(--radius-row) border border-border-subtle bg-bg-surface px-3 py-2 text-sm dark:bg-white/5">
              <FileSpreadsheetIcon className="size-4 shrink-0 text-status-success" />
              <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
              <span className="text-xs tabular-nums text-fg-tertiary">{t("ko", { taille: (f.size / 1024).toLocaleString(langue, { maximumFractionDigits: 0 }) })}</span>
              <button type="button" aria-label={`Retirer ${f.name}`} onClick={() => remove(i)} className="flex size-6 cursor-pointer items-center justify-center rounded-md text-fg-tertiary outline-none hover:bg-black/6 hover:text-fg-primary focus-visible:shadow-(--shadow-focus)">
                <XIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export { FileField };
