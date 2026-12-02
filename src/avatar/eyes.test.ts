import { describe, expect, it } from "vitest";
import {
  DEFAULT_EYE_COLOR,
  DEFAULT_EYE_CONFIG,
  resolveEyeColor,
} from "./eyes.js";

describe("eye configuration", () => {
  it("defaults to transparent cut-out eyes", () => {
    expect(DEFAULT_EYE_CONFIG).toEqual({ mode: "cutout" });
    expect(resolveEyeColor()).toBeUndefined();
    expect(resolveEyeColor({ mode: "cutout" })).toBeUndefined();
  });

  it("paints filled eyes white unless a valid hex color is given", () => {
    expect(resolveEyeColor({ mode: "fill" })).toBe(DEFAULT_EYE_COLOR);
    expect(resolveEyeColor({ mode: "fill", color: "#FFD166" })).toBe("#FFD166");
    expect(resolveEyeColor({ mode: "fill", color: "gold" })).toBe(
      DEFAULT_EYE_COLOR,
    );
    expect(resolveEyeColor({ mode: "fill", color: "#fff" })).toBe(
      DEFAULT_EYE_COLOR,
    );
  });
});
