import { cx } from "../cx";
import type { LinkComponent } from "./Button";
import { IconPoints } from "./icons";

const numberFormat = new Intl.NumberFormat("fr-FR");

export function formatPoints(points: number): string {
  return numberFormat.format(points);
}

export interface PointsPillProps {
  points: number;
  /** `sm`: header (number only, "points" read by screen readers); `lg`: "880 points". */
  size?: "sm" | "lg";
  /** Makes the pill a link (the header pill opens the box order). */
  href?: string;
  linkComponent?: LinkComponent;
  /** Extra text for screen readers, e.g. "commander ta box". */
  hint?: string;
  className?: string;
}

export function PointsPill({
  points,
  size = "sm",
  href,
  linkComponent: Link,
  hint,
  className,
}: PointsPillProps) {
  const classes = cx(
    "tmp-points",
    `tmp-points--${size}`,
    href !== undefined && "tmp-points--link",
    className,
  );
  const content = (
    <>
      <span className="tmp-points__value">
        {formatPoints(points)}
        {size === "lg" ? " points" : <span className="tmp-visually-hidden"> points</span>}
        {hint ? <span className="tmp-visually-hidden">{`, ${hint}`}</span> : null}
      </span>
      <IconPoints className="tmp-points__icon" />
    </>
  );
  if (href === undefined) return <span className={classes}>{content}</span>;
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
