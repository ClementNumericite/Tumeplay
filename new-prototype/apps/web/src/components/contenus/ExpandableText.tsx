"use client";

import { Button, IconChevronDown, VisuallyHidden, cx, typo } from "@repo/ui";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export interface ExpandableTextProps {
  id: string;
  /** Name of what is expanded, for screen readers (the content title). */
  label: string;
  /** False when the text is obviously short: no clamp, no toggle. */
  clampable: boolean;
  children: ReactNode;
}

/** Text clamped to a few lines with an "En lire plus" / "Refermer" disclosure button. */
export function ExpandableText({ id, label, clampable, children }: ExpandableTextProps) {
  const text = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(clampable);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    const element = text.current;
    if (!clampable || !element) return;
    const measure = () => {
      if (element.classList.contains("is-collapsed")) {
        setOverflowing(element.scrollHeight > element.clientHeight + 2);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [clampable]);

  function toggle() {
    const next = !expanded;
    setExpanded(next);
    if (!next) {
      requestAnimationFrame(() =>
        root.current?.querySelector("button")?.scrollIntoView({ block: "nearest" }),
      );
    }
  }

  const collapsed = clampable && !expanded;
  return (
    <div className="tmp-expandable" ref={root}>
      <div
        id={id}
        ref={text}
        className={cx(
          "tmp-expandable__text",
          collapsed && "is-collapsed",
          overflowing && "is-overflowing",
        )}
        data-testid="contenu-text"
      >
        {children}
      </div>
      {overflowing ? (
        <Button
          variant="ghost"
          size="md"
          className={cx("tmp-expandable__toggle", expanded && "is-expanded")}
          aria-expanded={expanded}
          aria-controls={id}
          icon={<IconChevronDown />}
          onClick={toggle}
          data-testid="contenu-toggle"
        >
          {expanded ? "Refermer" : "En lire plus"}
          <VisuallyHidden>{typo(` : ${label}`)}</VisuallyHidden>
        </Button>
      ) : null}
    </div>
  );
}
