import { BackLink, Underline, cx, typo } from "@repo/ui";
import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";

export interface PageTitleProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Text of the page h1. */
  title: ReactNode;
  /** Paragraphs under the title; a string is wrapped in a <p>. */
  intro?: ReactNode;
  /** Back arrow above the title. */
  back?: { href: string; label?: string };
  /** Inline next to the h1, e.g. a sound button. */
  aside?: ReactNode;
  size?: "l" | "xl";
  align?: "start" | "center";
  underline?: boolean;
  /** Id of the h1, for aria-labelledby. */
  titleId?: string;
}

export function PageTitle({
  title,
  intro,
  back,
  aside,
  size = "l",
  align = "start",
  underline = true,
  titleId,
  className,
  ...rest
}: PageTitleProps) {
  return (
    <div
      className={cx("tmp-page-title", align === "center" && "tmp-page-title--center", className)}
      {...rest}
    >
      {back ? (
        <BackLink
          href={back.href}
          label={back.label === undefined ? undefined : typo(back.label)}
          linkComponent={Link}
          className="tmp-page-title__back"
        />
      ) : null}
      <div className="tmp-page-title__heading">
        <h1 id={titleId} className={`tmp-title-${size}`}>
          {title}
        </h1>
        {aside}
      </div>
      {underline ? <Underline align={align} /> : null}
      {intro ? (
        <div className="tmp-page-title__intro">
          {typeof intro === "string" ? <p>{intro}</p> : intro}
        </div>
      ) : null}
    </div>
  );
}
