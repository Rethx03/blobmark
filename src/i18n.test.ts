import { describe, expect, it } from "vitest";
import { COPY } from "./i18n.js";

describe("interface translations", () => {
  it("covers every localizable domain identity", () => {
    for (const language of ["en", "zh"] as const) {
      expect(Object.keys(COPY[language].groups)).toEqual(Object.keys(COPY.en.groups));
      expect(Object.keys(COPY[language].states)).toEqual(Object.keys(COPY.en.states));
      expect(Object.keys(COPY[language].shapes)).toEqual(Object.keys(COPY.en.shapes));
      expect(Object.keys(COPY[language].colors)).toEqual(Object.keys(COPY.en.colors));
    }
  });

  it("provides Chinese labels for state, shape, and color controls", () => {
    expect(COPY.zh.states["powering-down"]).toBe("关机");
    expect(COPY.zh.shapes.squircle).toBe("圆角方形");
    expect(COPY.zh.colors.violet).toBe("紫色");
  });

  it("labels the panel expand and collapse controls", () => {
    for (const language of ["en", "zh"] as const) {
      expect(COPY[language].expandPanel.length).toBeGreaterThan(0);
      expect(COPY[language].collapsePanel.length).toBeGreaterThan(0);
    }
    expect(COPY.zh.expandPanel).toBe("展开面板");
    expect(COPY.zh.collapsePanel).toBe("收起面板");
  });

  it("covers both eye modes in each language", () => {
    for (const language of ["en", "zh"] as const) {
      expect(COPY[language].eyeCutout.length).toBeGreaterThan(0);
      expect(COPY[language].eyeFill.length).toBeGreaterThan(0);
      expect(COPY[language].eyeColor.length).toBeGreaterThan(0);
    }
    expect(COPY.zh.eyeCutout).toBe("透明");
    expect(COPY.zh.eyeFill).toBe("填充");
  });
});
