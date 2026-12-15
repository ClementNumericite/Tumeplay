import { cx } from "../cx";

export interface StepperProps {
  steps: readonly string[];
  /** 1-based index of the current step. */
  current: number;
  label?: string;
  className?: string;
}

export function Stepper({
  steps,
  current,
  label = "Étapes de la commande",
  className,
}: StepperProps) {
  const total = steps.length;
  const position = Math.min(Math.max(Math.trunc(current), 1), Math.max(total, 1));
  return (
    <div className={cx("tmp-stepper", className)}>
      <p className="tmp-stepper__status">
        <span className="tmp-stepper__count">
          Étape {position} sur {total}
        </span>
        <span className="tmp-stepper__name">{steps[position - 1]}</span>
      </p>
      <ol className="tmp-stepper__list" aria-label={label}>
        {steps.map((step, index) => {
          const state = index + 1 < position ? "done" : index + 1 === position ? "current" : "todo";
          return (
            <li
              key={step}
              className={cx("tmp-stepper__step", `is-${state}`)}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="tmp-visually-hidden">
                {step}
                {state === "done" ? " (terminée)" : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
