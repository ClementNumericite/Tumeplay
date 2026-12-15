import { cx } from "@repo/ui";
import { IconDie } from "./icons";

export interface ImageFallbackProps {
  /** Varies the gradient so neighbouring cards do not look identical. */
  variant?: number;
  size?: "band" | "cover";
  className?: string;
}

/** Decorative stand-in for a missing or unreadable picture. */
export function ImageFallback({ variant = 0, size = "cover", className }: ImageFallbackProps) {
  return (
    <div
      className={cx(
        "tmp-image-fallback",
        `tmp-image-fallback--${size}`,
        `tmp-image-fallback--v${Math.abs(variant) % 4}`,
        className,
      )}
      aria-hidden="true"
      data-testid="image-fallback"
    >
      <IconDie className="tmp-image-fallback__die" />
      <IconDie className="tmp-image-fallback__die tmp-image-fallback__die--small" />
    </div>
  );
}
