import { describe, expect, it } from "vitest";
import {
  canonicalBody,
  createAppearance,
  createMarkEngine,
  defaultFill,
} from "../engine/mark-engine.js";
import {
  createMarkEngineForOptions,
  resolveColorHex,
  updateMarkEngine,
  type MarkEngineOptions,
} from "./markEngine.js";
import { listMarkStates } from "./stateModel.js";
import type { MarkState } from "./types.js";

const options: MarkEngineOptions = {
  id: "mark-engine-test",
  shape: "star",
  color: "blue",
  state: "working",
  size: 240,
  paused: false,
  followPointer: true,
  reducedMotion: false,
  maxFrameRate: 60,
};

const probeOptions = (state: MarkState): MarkEngineOptions => ({
  id: `probe-${state}`,
  shape: "blob",
  color: "blue",
  state,
  size: 96,
  paused: true,
  followPointer: false,
  reducedMotion: true,
  maxFrameRate: 30,
});

describe("Mark engine", () => {
  it("maps the public shape names to engine bodies", () => {
    expect(canonicalBody("blob")).toBe("sphere");
    expect(canonicalBody("star")).toBe("star6");
    expect(canonicalBody("heart")).toBe("heartChubby");
    expect(canonicalBody("flower")).toBe("starFlower");
    expect(canonicalBody("gem")).toBe("gem");
  });

  it("creates solid and cutout appearances", () => {
    expect(createAppearance("#1084fe").cutout).toBe(true);
    expect(createAppearance("#1084fe").inkPaint).toBe("#1084fe");
    expect(createAppearance("#1084fe", "#ffffff").cutout).toBe(false);
    expect(createAppearance("#1084fe", "#ffffff").spotPaint).toBe("#ffffff");
  });

  it("maps eye configuration onto the engine appearance", () => {
    const cutout = updateMarkEngine(options).appearance;
    expect(cutout?.cutout).toBe(true);
    expect(cutout?.spotPaint).toBeUndefined();

    const filled = updateMarkEngine({
      ...options,
      eyes: { mode: "fill", color: "#ffd166" },
    }).appearance;
    expect(filled?.cutout).toBe(false);
    expect(filled?.spotPaint).toBe("#ffd166");

    const defaultFillColor = updateMarkEngine({
      ...options,
      eyes: { mode: "fill" },
    }).appearance;
    expect(defaultFillColor?.spotPaint).toBe("#ffffff");
  });

  it("resolves preset and custom ink colors", () => {
    expect(resolveColorHex("blue", "#12ab9f")).toBe("#12ab9f");
    expect(resolveColorHex("blue", "invalid")).toBe("#1084fe");
    expect(resolveColorHex("violet")).toBe("#9159fe");
  });

  it("creates and updates the public engine contract", () => {
    const engine = createMarkEngineForOptions(options);
    expect(typeof engine.attach).toBe("function");
    expect(typeof engine.update).toBe("function");
    expect(typeof engine.poke).toBe("function");
    expect(defaultFill).toBe(0.92);

    const input = updateMarkEngine({ ...options, state: "finished" });
    expect(input.state).toBe("finished");
    expect(input.body).toBe("star6");
    expect(input.fill).toBe(defaultFill);

    const direct = createMarkEngine({
      id: "direct",
      body: canonicalBody("blob"),
      appearance: createAppearance("#1084fe"),
      size: 120,
      fill: defaultFill,
      state: "idle",
    });
    expect(Object.keys(direct).sort()).toEqual(Object.keys(engine).sort());
  });

  // The catalog is typed, so TypeScript cannot prove the engine implements it.
  // These are the cross-layer guards: every advertised state must build and
  // switch through the same adapter `MarkCanvas` uses.
  it("builds an engine for every state in the public catalog", () => {
    const states = listMarkStates();
    expect(states.length).toBeGreaterThan(0);

    for (const state of states) {
      expect(
        () => createMarkEngineForOptions(probeOptions(state)),
        state,
      ).not.toThrow();
    }
  });

  it("switches to every state in the public catalog", () => {
    const engine = createMarkEngineForOptions(probeOptions("idle"));

    for (const state of listMarkStates()) {
      expect(
        () => engine.update(updateMarkEngine(probeOptions(state))),
        state,
      ).not.toThrow();
    }
  });
});
