import { cx } from "../cx";

export interface SpinnerProps {
  /** Announced to assistive technologies; ignored when `decorative`. */
  label?: string;
  size?: "sm" | "md";
  /** Hide from assistive technologies, e.g. inside a button that already announces its state. */
  decorative?: boolean;
  className?: string;
}

export function Spinner({
  label = "Chargement…",
  size = "md",
  decorative = false,
  className,
}: SpinnerProps) {
  const circle = <span className="tmp-spinner__circle" aria-hidden="true" />;
  if (decorative) {
    return <span className={cx("tmp-spinner", `tmp-spinner--${size}`, className)}>{circle}</span>;
  }
  return (
    <span role="status" className={cx("tmp-spinner", `tmp-spinner--${size}`, className)}>
      {circle}
      <span className="tmp-visually-hidden">{label}</span>
    </span>
  );
}
