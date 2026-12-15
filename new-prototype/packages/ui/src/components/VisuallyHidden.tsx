import type { HTMLAttributes } from "react";
import { cx } from "../cx";

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLElement> {
  as?: "span" | "div" | "p" | "h1" | "h2" | "h3" | "label" | "legend";
}

export function VisuallyHidden({ as: Tag = "span", className, ...rest }: VisuallyHiddenProps) {
  return <Tag className={cx("tmp-visually-hidden", className)} {...rest} />;
}
