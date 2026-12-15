import { cx } from "../cx";

export interface UnderlineProps {
  align?: "start" | "center";
  className?: string;
}

/** Decorative magenta bar under titles and between sections. */
export function Underline({ align = "start", className }: UnderlineProps) {
  return (
    <span
      className={cx("tmp-underline", align === "center" && "tmp-underline--center", className)}
      aria-hidden="true"
    />
  );
}
