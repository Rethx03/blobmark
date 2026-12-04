// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.js";
import { SHAPE_OPTIONS } from "./avatar/types.js";

let container: HTMLDivElement;
let root: Root;

const installMatchMedia = (): void => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  });
};

const render = async (): Promise<void> => {
  await act(async () => {
    root.render(<App />);
  });
};

describe("demo app", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    installMatchMedia();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      false;
  });

  it("renders the shape grid without nested interactive controls", async () => {
    await render();

    const grid = container.querySelector(".shape-grid");
    expect(grid).not.toBeNull();

    const glyphs = grid?.querySelectorAll(".blob-mark") ?? [];
    expect(glyphs).toHaveLength(SHAPE_OPTIONS.length);
    for (const glyph of glyphs) {
      expect(glyph.getAttribute("role")).toBe("img");
      expect(glyph.hasAttribute("tabindex")).toBe(false);
    }

    expect(
      grid?.querySelectorAll(
        'button button, button [role="button"], button [tabindex]',
      ),
    ).toHaveLength(0);
  });
});
