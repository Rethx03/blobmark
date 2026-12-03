import { describe, expect, it } from "vitest";
import * as api from "./index.js";

describe("package surface", () => {
  it("exports components, hook, catalogs, presets, and actions", () => {
    expect(api.BlobMark).toBeDefined();
    expect(api.MarkCanvas).toBe(api.BlobMark);
    expect(typeof api.useBlobMark).toBe("function");
    expect(typeof api.mountBlobMark).toBe("function");
    expect(typeof api.createAvatarConfig).toBe("function");
    expect(typeof api.createAvatarActionRunner).toBe("function");
    // The readable reconstruction renderer was removed; nothing may re-export it.
    expect("SvgBlobMark" in api).toBe(false);
    expect("MarkMotionEngine" in api).toBe(false);
  });

  it("ships the full shape, color, and state catalogs", () => {
    expect(api.SHAPE_OPTIONS).toHaveLength(28);
    expect(api.COLOR_OPTIONS).toHaveLength(11);
    expect(api.MARK_STATE_GROUPS.flatMap((group) => group.states)).toHaveLength(65);
    expect(api.listMarkStates()).toHaveLength(65);
    expect(Object.keys(api.AVATAR_PRESETS).length).toBeGreaterThanOrEqual(8);
    expect(Object.keys(api.AVATAR_ACTIONS).length).toBeGreaterThanOrEqual(12);
  });

  it("exposes the state derivation and the engine primitives", () => {
    const state = api.deriveMarkState(
      { isRunning: true, currentActivity: { verb: "coding" } },
      Date.now(),
    );
    expect(state).toBe("coding");
    expect(typeof api.createMarkEngine).toBe("function");
    expect(typeof api.canonicalBody).toBe("function");
    expect(api.defaultFill).toBeGreaterThan(0);
  });

  it("exports the eye configuration helpers", () => {
    expect(api.DEFAULT_EYE_CONFIG).toEqual({ mode: "cutout" });
    expect(api.DEFAULT_EYE_COLOR).toMatch(/^#[0-9a-f]{6}$/i);
    expect(api.resolveEyeColor({ mode: "fill", color: "#ffd166" })).toBe(
      "#ffd166",
    );
  });
});
