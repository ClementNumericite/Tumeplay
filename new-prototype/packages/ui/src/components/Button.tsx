import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentType, ReactNode } from "react";
import { cx } from "../cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "md" | "lg";

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width of the column, capped at 360 px. */
  block?: boolean;
}

export function buttonClassName({
  variant = "primary",
  size = "lg",
  block = false,
}: ButtonStyleOptions = {}): string {
  return cx(
    "tmp-button",
    `tmp-button--${variant}`,
    `tmp-button--${size}`,
    block && "tmp-button--block",
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleOptions {
  loading?: boolean;
  /** Announced while `loading`. */
  loadingLabel?: string;
  icon?: ReactNode;
}

export function Button({
  variant,
  size,
  block,
  loading = false,
  loadingLabel = "Chargement…",
  icon,
  type = "button",
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClassName({ variant, size, block }), loading && "is-loading", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size="sm" decorative className="tmp-button__spinner" /> : null}
      {icon ? <span className="tmp-button__icon">{icon}</span> : null}
      <span className="tmp-button__label">{children}</span>
      {loading ? <span className="tmp-visually-hidden">{loadingLabel}</span> : null}
    </button>
  );
}

export type LinkComponent = ComponentType<
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
>;

export interface LinkButtonProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">, ButtonStyleOptions {
  /** Omit to render a disabled link (no href, `aria-disabled`). */
  href?: string;
  icon?: ReactNode;
  /** Router link, e.g. `next/link`; defaults to `<a>`. */
  linkComponent?: LinkComponent;
}

export function LinkButton({
  variant,
  size,
  block,
  icon,
  href,
  linkComponent: Link,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  const classes = cx(buttonClassName({ variant, size, block }), className);
  const content = (
    <>
      {icon ? <span className="tmp-button__icon">{icon}</span> : null}
      <span className="tmp-button__label">{children}</span>
    </>
  );
  if (href === undefined) {
    return (
      <a className={classes} aria-disabled="true" role="link" {...rest}>
        {content}
      </a>
    );
  }
  if (Link) {
    return (
      <Link href={href} className={classes} {...rest}>
        {content}
      </Link>
    );
  }
  return (
    <a href={href} className={classes} {...rest}>
      {content}
    </a>
  );
}
