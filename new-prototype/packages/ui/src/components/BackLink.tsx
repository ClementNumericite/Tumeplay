import { cx } from "../cx";
import type { LinkComponent } from "./Button";
import { IconBack } from "./icons";

export interface BackLinkProps {
  href: string;
  label?: string;
  /** Shows the label next to the arrow; otherwise it is only read by screen readers. */
  showLabel?: boolean;
  linkComponent?: LinkComponent;
  className?: string;
}

export function BackLink({
  href,
  label = "Retour",
  showLabel = false,
  linkComponent: Link,
  className,
}: BackLinkProps) {
  const classes = cx("tmp-back-link", showLabel && "tmp-back-link--labelled", className);
  const content = (
    <>
      <IconBack className="tmp-back-link__icon" />
      <span className={showLabel ? "tmp-back-link__label" : "tmp-visually-hidden"}>{label}</span>
    </>
  );
  if (Link) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }
  return (
    <a href={href} className={classes}>
      {content}
    </a>
  );
}
