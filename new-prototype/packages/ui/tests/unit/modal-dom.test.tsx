// @vitest-environment happy-dom
import { StrictMode, act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Modal } from "../../src/components/Modal";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

// Browsers fire "close" in a queued task, not inside close(): happy-dom fires it synchronously.
function queueCloseEventLikeBrowsers() {
  const proto = HTMLDialogElement.prototype;
  const original = { close: proto.close, showModal: proto.showModal };
  proto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    setTimeout(() => this.dispatchEvent(new Event("close")), 0);
  };
  return () => Object.assign(proto, original);
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 5));

let container: HTMLDivElement;
let root: Root;
let restoreDialog: () => void;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  restoreDialog = queueCloseEventLikeBrowsers();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  restoreDialog();
});

function OpenOnMount({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" id="trigger" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      <Modal
        open={open}
        title="Presque !"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
      >
        <p>Contenu</p>
      </Modal>
    </>
  );
}

describe("Modal in the browser", () => {
  it("stays open when it is opened on mount under strict mode", async () => {
    const onClose = vi.fn();
    act(() =>
      root.render(
        <StrictMode>
          <OpenOnMount onClose={onClose} />
        </StrictMode>,
      ),
    );
    await act(nextTask);
    expect(onClose).not.toHaveBeenCalled();
    expect(container.querySelector("dialog")?.open).toBe(true);
    expect(container.textContent).toContain("Contenu");
  });

  it("reports a close made by the browser itself", async () => {
    const onClose = vi.fn();
    act(() => root.render(<OpenOnMount onClose={onClose} />));
    const dialog = container.querySelector("dialog");
    act(() => dialog?.close());
    await act(nextTask);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog?.open).toBe(false);
  });

  it("does not call onClose again when the parent closes it", async () => {
    const onClose = vi.fn();
    act(() => root.render(<OpenOnMount onClose={onClose} />));
    act(() => container.querySelector<HTMLButtonElement>(".tmp-modal__close")?.click());
    await act(nextTask);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.querySelector("dialog")?.open).toBe(false);
  });
});
