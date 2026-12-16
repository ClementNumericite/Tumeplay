"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { cx } from "../cx";
import { FOCUSABLE_SELECTOR, lockScroll, nextFocusTarget } from "../modal-utils";
import { IconClose } from "./icons";

export interface ModalProps {
  open: boolean;
  /** Called on Escape, the close button and a click on the veil (not for `alertdialog`). */
  onClose: () => void;
  title: ReactNode;
  hideTitle?: boolean;
  description?: ReactNode;
  children?: ReactNode;
  /** Actions pinned under the scrolling body. */
  footer?: ReactNode;
  tone?: "light" | "dark";
  role?: "dialog" | "alertdialog";
  closeLabel?: string;
  /** Receives focus on open instead of the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  hideTitle = false,
  description,
  children,
  footer,
  tone = "light",
  role = "dialog",
  closeLabel = "Fermer",
  initialFocusRef,
  className,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const openRef = useRef(open);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = description ? `${baseId}-description` : undefined;

  useEffect(() => {
    onCloseRef.current = onClose;
    openRef.current = open;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    initialFocusRef?.current?.focus();
    const releaseScroll = lockScroll(document.documentElement);
    return () => {
      releaseScroll();
      if (dialog.open) dialog.close();
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [open, initialFocusRef]);

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onCloseRef.current();
  }

  // The browser may still close the dialog itself (repeated Escape without user activation).
  // "close" is fired from a queued task: under strict mode the event of the effect clean-up arrives
  // after the dialog was reopened, and must not close it again.
  function handleNativeClose(event: SyntheticEvent<HTMLDialogElement>) {
    if (openRef.current && !event.currentTarget.open) onCloseRef.current();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const focusables = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter((element) => element.getClientRects().length > 0);
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target = nextFocusTarget(focusables, active, event.shiftKey);
    if (focusables.length === 0) {
      event.preventDefault();
    } else if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (role === "dialog" && event.target === event.currentTarget) onCloseRef.current();
  }

  return (
    <dialog
      ref={dialogRef}
      className={cx("tmp-modal", `tmp-modal--${tone}`, className)}
      role={role === "alertdialog" ? "alertdialog" : undefined}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      data-surface={tone === "light" ? "light" : undefined}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
    >
      {open ? (
        <div className="tmp-modal__sheet">
          <div className="tmp-modal__header">
            <h2 id={titleId} className={cx("tmp-modal__title", hideTitle && "tmp-visually-hidden")}>
              {title}
            </h2>
            <button type="button" className="tmp-modal__close" onClick={() => onCloseRef.current()}>
              <IconClose className="tmp-modal__close-icon" />
              <span className="tmp-visually-hidden">{closeLabel}</span>
            </button>
          </div>
          <div className="tmp-modal__body">
            {description ? (
              <p id={descriptionId} className="tmp-modal__description">
                {description}
              </p>
            ) : null}
            {children}
          </div>
          {footer ? <div className="tmp-modal__footer">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
