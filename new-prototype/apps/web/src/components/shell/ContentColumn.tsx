import { cx } from "@repo/ui";
import type { HTMLAttributes } from "react";

export interface ContentColumnProps extends HTMLAttributes<HTMLElement> {
  /** `narrow`: 480 px reading and form column; `wide`: 1120 px for card grids and dashboards. */
  width?: "narrow" | "wide";
  as?: "div" | "section" | "article";
}

export function ContentColumn({
  width = "narrow",
  as: Tag = "div",
  className,
  ...rest
}: ContentColumnProps) {
  return <Tag className={cx("tmp-column", `tmp-column--${width}`, className)} {...rest} />;
}
