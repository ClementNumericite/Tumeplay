import { useId, type ReactNode } from "react";
import { cx } from "../cx";

export interface IconProps {
  className?: string;
  /** Accessible name; without it the icon is decorative and hidden from assistive technologies. */
  title?: string;
}

function Svg({
  className,
  title,
  viewBox,
  children,
}: IconProps & { viewBox: string; children: ReactNode }) {
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true };
  return (
    <svg
      className={cx("tmp-icon", className)}
      viewBox={viewBox}
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y}
    >
      {children}
    </svg>
  );
}

export function IconBack(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <path
        d="M21 12H3.5M10 5l-7 7 7 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <path
        d="M3 12h17.5M14 5l7 7-7 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <Svg viewBox="0 0 32 32" {...props}>
      <circle cx="16" cy="16" r="16" fill="#c80652" />
      <path
        d="M10.5 10.5l11 11M21.5 10.5l-11 11"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function IconSound(props: IconProps) {
  return (
    <Svg viewBox="0 0 32 32" {...props}>
      <circle cx="16" cy="16" r="15" fill="#fff" stroke="#c80652" strokeWidth="2" />
      <path d="M8 13h3.5L16 9.5v13L11.5 19H8z" fill="#c80652" />
      <path
        d="M19 13a4 4 0 0 1 0 6M21.5 10.5a7.5 7.5 0 0 1 0 11"
        fill="none"
        stroke="#c80652"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function IconPoints(props: IconProps) {
  const gradientId = useId();
  return (
    <Svg viewBox="0 0 64 64" {...props}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0.5" stopColor="#c80652" />
          <stop offset="1" stopColor="#eb6934" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${gradientId})`} />
      <path
        d="M32 25c-7-5-18-1.5-17.5 10C15 45 24 52 32 50.5 40 52 49 45 49.5 35 50 23.5 39 20 32 25z"
        fill="#fff"
      />
      <path
        d="M31 26c6 5 7.5 14.5 1 22.5"
        fill="none"
        stroke="#c80652"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M32 25c0-3.5-.8-6.5-2.5-9"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M32.5 17.5c3.5-5 10-5.5 14-2.5-3.5 4.5-9.5 5-14 2.5z" fill="#fff" />
    </Svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <path
        d="M6 9l6 6 6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="17" r="1.3" fill="currentColor" />
    </Svg>
  );
}

export function IconInfo(props: IconProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 10.5V17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="7" r="1.3" fill="currentColor" />
    </Svg>
  );
}
