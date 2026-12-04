// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  canonicalBody,
  createAppearance,
  createMarkEngine,
  defaultFill,
} from "../engine/mark-engine.js";

describe("mark engine DOM wiring", () => {
  it("scopes pointer tracking to the host element", () => {
    const host = document.createElement("div");
    const canvas = document.createElement("div");
    host.appendChild(canvas);
    document.body.appendChild(host);

    const engine = createMarkEngine({
      id: "pointer-scope",
      body: canonicalBody("blob"),
      appearance: createAppearance("#1084fe"),
      size: 120,
      fill: defaultFill,
      state: "idle",
      isFollowingPointer: true,
    });
    const hostAdd = vi.spyOn(host, "addEventListener");
    const hostRemove = vi.spyOn(host, "removeEventListener");
    const windowAdd = vi.spyOn(window, "addEventListener");

    const detach = engine.attach({ host, canvas });
    try {
      expect(hostAdd).toHaveBeenCalledWith(
        "pointermove",
        expect.any(Function),
        { passive: true },
      );
      expect(hostAdd).toHaveBeenCalledWith(
        "pointerleave",
        expect.any(Function),
      );
      // A global listener would make every mounted mark react to every
      // pointer move, even outside the mark itself.
      expect(windowAdd).not.toHaveBeenCalledWith(
        "pointermove",
        expect.anything(),
        expect.anything(),
      );
    } finally {
      detach();
      host.remove();
    }

    expect(hostRemove).toHaveBeenCalledWith(
      "pointermove",
      expect.any(Function),
    );
    expect(hostRemove).toHaveBeenCalledWith(
      "pointerleave",
      expect.any(Function),
    );
  });
});
