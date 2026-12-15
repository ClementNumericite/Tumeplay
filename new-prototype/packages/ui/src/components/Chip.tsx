import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cx } from "../cx";

export type ChipTone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";

export function chipClassName({
  tone = "neutral",
  selected = false,
}: { tone?: ChipTone; selected?: boolean } = {}): string {
  return cx("tmp-chip", `tmp-chip--${tone}`, selected && "is-selected");
}

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
}

export function Chip({ tone, className, ...rest }: ChipProps) {
  return <span className={cx(chipClassName({ tone }), className)} {...rest} />;
}

export interface ToggleChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pressed: boolean;
}

/** Filter chip (e.g. communes): a toggle button with `aria-pressed`. */
export function ToggleChip({ pressed, type = "button", className, ...rest }: ToggleChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cx(chipClassName({ selected: pressed }), "tmp-chip--toggle", className)}
      {...rest}
    />
  );
}
