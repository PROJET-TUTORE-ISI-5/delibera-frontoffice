import * as React from "react";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { withRef } from "@/lib/with-ref";

type StepState = "done" | "current" | "upcoming";

/** Étapes d'un processus (ex. Saisie → Vérification → Délibération → Publication). */
const Stepper = withRef(function Stepper({
  className,
  steps,
  current,
  ...props
}: React.ComponentProps<"ol"> & { steps: { title: string; description?: string }[]; current: number }) {
  return (
    <ol data-slot="stepper" className={cn("flex w-full items-start", className)} {...props}>
      {steps.map((step, i) => {
        const state: StepState = i < current ? "done" : i === current ? "current" : "upcoming";
        return (
          <li key={step.title} data-state={state} aria-current={state === "current" ? "step" : undefined} className="group/step relative flex flex-1 flex-col gap-2">
            <div className="flex items-center">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-medium tabular-nums shadow-[inset_0_-1px_0_0_rgba(0,0,0,0.08)]",
                  state === "done" && "bg-status-success text-white",
                  state === "current" && "bg-brand-blue text-white",
                  state === "upcoming" && "bg-bg-inset text-fg-tertiary dark:bg-white/10",
                )}
              >
                {state === "done" ? <CheckIcon className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              {i < steps.length - 1 ? (
                <span className={cn("mx-2 h-px flex-1", i < current ? "bg-status-success" : "bg-border-divider")} />
              ) : null}
            </div>
            <div className="pr-4">
              <p className={cn("text-sm font-medium", state === "upcoming" ? "text-fg-tertiary" : "text-fg-primary")}>{step.title}</p>
              {step.description ? <p className="text-xs text-fg-tertiary">{step.description}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
});

export { Stepper, type StepState };
