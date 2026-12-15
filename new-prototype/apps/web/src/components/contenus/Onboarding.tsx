"use client";

import { Button, IconBack, LinkButton, VisuallyHidden, cx, typo } from "@repo/ui";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { Diapositive } from "@/server/contenus";
import { CmsImage } from "./CmsImage";

export interface OnboardingProps {
  diapositives: Diapositive[];
}

function slideId(index: number): string {
  return `diapositive-${index + 1}`;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Swipeable slides (native scroll snapping), with arrows, dots and "Commencer" on every slide. */
export function Onboarding({ diapositives }: OnboardingProps) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const target = useRef<number | null>(null);
  const total = diapositives.length;

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => {
      const position = element.scrollLeft / Math.max(1, element.clientWidth);
      if (target.current !== null) {
        // Programmatic scroll in progress: keep the requested slide until it is reached.
        if (Math.abs(position - target.current) > 0.02) return;
        target.current = null;
      }
      setCurrent(Math.min(total - 1, Math.max(0, Math.round(position))));
    };
    const settle = () => {
      target.current = null;
      update();
    };
    element.addEventListener("scroll", update, { passive: true });
    element.addEventListener("scrollend", settle);
    return () => {
      element.removeEventListener("scroll", update);
      element.removeEventListener("scrollend", settle);
    };
  }, [total]);

  const goTo = useCallback(
    (index: number) => {
      const element = track.current;
      if (!element) return;
      const next = Math.min(total - 1, Math.max(0, index));
      target.current = next;
      element.scrollTo({
        left: next * element.clientWidth,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
      setCurrent(next);
    },
    [total],
  );

  function onDot(event: MouseEvent<HTMLAnchorElement>, index: number) {
    event.preventDefault();
    goTo(index);
  }

  const slide = diapositives[current];
  return (
    <section
      className="tmp-onboarding"
      aria-roledescription="carrousel"
      aria-label="Présentation de TuMePlay"
      data-testid="onboarding"
    >
      <div
        ref={track}
        className="tmp-onboarding__track"
        tabIndex={0}
        role="group"
        aria-label="Diapositives"
        data-testid="onboarding-track"
      >
        {diapositives.map((diapositive, index) => (
          <div
            key={slideId(index)}
            id={slideId(index)}
            className="tmp-onboarding__slide"
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${index + 1} sur ${total}`}
            aria-hidden={index === current ? undefined : true}
            data-testid="onboarding-slide"
          >
            <div className="tmp-onboarding__picture">
              <CmsImage
                image={diapositive.image}
                sizes="(min-width: 768px) 560px, 100vw"
                priority={index === 0}
                fallback={{ variant: index }}
              />
            </div>
            <h2 className="tmp-title-l tmp-onboarding__title">{typo(diapositive.titre)}</h2>
            <p className="tmp-onboarding__text">{typo(diapositive.texte)}</p>
          </div>
        ))}
      </div>

      <div className="tmp-onboarding__controls">
        <Button
          variant="ghost"
          size="md"
          className="tmp-onboarding__arrow"
          icon={<IconBack />}
          onClick={() => goTo(current - 1)}
          disabled={current === 0}
          data-testid="onboarding-previous"
        >
          <VisuallyHidden>Diapositive précédente</VisuallyHidden>
        </Button>
        <ol className="tmp-onboarding__dots">
          {diapositives.map((diapositive, index) => (
            <li key={slideId(index)}>
              <a
                href={`#${slideId(index)}`}
                className={cx("tmp-onboarding__dot", index === current && "is-current")}
                aria-current={index === current ? "step" : undefined}
                onClick={(event) => onDot(event, index)}
                data-testid="onboarding-dot"
              >
                <VisuallyHidden>
                  {typo(`Diapositive ${index + 1} : ${diapositive.titre}`)}
                </VisuallyHidden>
              </a>
            </li>
          ))}
        </ol>
        <Button
          variant="ghost"
          size="md"
          className="tmp-onboarding__arrow tmp-onboarding__arrow--next"
          icon={<IconBack />}
          onClick={() => goTo(current + 1)}
          disabled={current === total - 1}
          data-testid="onboarding-next"
        >
          <VisuallyHidden>Diapositive suivante</VisuallyHidden>
        </Button>
      </div>
      <p className="tmp-visually-hidden" aria-live="polite">
        {slide ? typo(`Diapositive ${current + 1} sur ${total} : ${slide.titre}`) : null}
      </p>

      <div className="tmp-onboarding__start">
        <LinkButton href="/" linkComponent={Link} data-testid="onboarding-start">
          Commencer
        </LinkButton>
      </div>
    </section>
  );
}
