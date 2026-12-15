import type { ReactNode } from "react";
import { cx } from "../cx";
import { IconAlert, IconCheck, IconInfo } from "./icons";

export type AlertTone = "info" | "success" | "warning" | "danger";

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** Announce on insertion: `role="alert"` for danger, `role="status"` otherwise. */
  announce?: boolean;
  action?: ReactNode;
  className?: string;
}

const icons = { info: IconInfo, success: IconCheck, warning: IconAlert, danger: IconAlert };

export function Alert({
  tone = "info",
  title,
  children,
  announce = false,
  action,
  className,
}: AlertProps) {
  const Icon = icons[tone];
  const role = announce ? (tone === "danger" ? "alert" : "status") : undefined;
  return (
    <div role={role} className={cx("tmp-alert", `tmp-alert--${tone}`, className)}>
      <Icon className="tmp-alert__icon" />
      <div className="tmp-alert__content">
        {title ? <p className="tmp-alert__title">{title}</p> : null}
        {children ? <div className="tmp-alert__text">{children}</div> : null}
        {action ? <div className="tmp-alert__action">{action}</div> : null}
      </div>
    </div>
  );
}
