import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { afterEach, beforeEach, vi } from "vitest";

configure({ asyncUtilTimeout: 5000 });
MotionGlobalConfig.skipAnimations = true;

window.matchMedia = (consulta: string) =>
  ({ matches: consulta.includes("reduce"), media: consulta, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList;

const abertosPor = new WeakMap<HTMLDialogElement, Element | null>();

HTMLDialogElement.prototype.showModal = function showModal() {
  if (this.open || !this.isConnected) {
    throw new DOMException("O diálogo já está aberto ou fora da página.", "InvalidStateError");
  }
  abertosPor.set(this, document.activeElement);
  this.open = true;
  this.querySelector<HTMLElement>("[autofocus], input, select, button")?.focus();
};

HTMLDialogElement.prototype.close = function close() {
  if (this.open) {
    this.open = false;
    const anterior = abertosPor.get(this);
    if (anterior instanceof HTMLElement) {
      anterior.focus();
    }
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  }
};

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
