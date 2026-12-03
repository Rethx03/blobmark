import { describe, expect, it } from "vitest";
import {
  canonicalBody,
  createAppearance,
  createMarkEngine,
  createMotionCore,
  createStateGraph,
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

interface MotionFrame {
  readonly quat: readonly [number, number, number, number];
  readonly offset: readonly [number, number];
  readonly squash: readonly [number, number];
}

interface MotionCore {
  advance(deltaSeconds: number): void;
  frame(): MotionFrame;
}

interface MotionGraph {
  advance(deltaSeconds: number): void;
}

const sampleMotion = (
  state: MarkState,
  seconds: number,
): readonly MotionFrame[] => {
  const core = createMotionCore({ body: "sphere" }) as MotionCore;
  const graph = createStateGraph(core, state, { seed: 7 }) as MotionGraph;
  const frames: MotionFrame[] = [];
  const steps = Math.round(seconds * 60);
  for (let step = 0; step < steps; step += 1) {
    graph.advance(1 / 60);
    core.advance(1 / 60);
    frames.push(core.frame());
  }
  return frames;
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

  // The new Lab states are hand-authored clips, so the catalog checks above can
  // only prove they load. These probes prove the clips actually move.
  it("gives the new Lab states real motion", () => {
    const rotationAngle = (frame: MotionFrame): number =>
      2 * Math.acos(Math.min(1, Math.abs(frame.quat[0]))) * (180 / Math.PI);
    const peak = <T>(frames: readonly T[], read: (frame: T) => number): number =>
      Math.max(...frames.map(read));

    const pulse = sampleMotion("pulsing", 1.2);
    expect(peak(pulse, (frame) => frame.squash[0])).toBeGreaterThan(1.1);

    const shake = sampleMotion("disagreeing", 1);
    expect(peak(shake, rotationAngle)).toBeGreaterThan(10);

    const peek = sampleMotion("peeking", 1.2);
    expect(peak(peek, rotationAngle)).toBeGreaterThan(20);

    const present = sampleMotion("presenting", 1.2);
    expect(Math.min(...present.map((frame) => frame.squash[0]))).toBeLessThan(
      0.98,
    );
    expect(peak(present, (frame) => frame.squash[0])).toBeGreaterThan(1.05);

    const float = sampleMotion("floating", 2.4);
    expect(
      peak(float, (frame) => Math.abs(frame.offset[1])),
    ).toBeGreaterThan(0.02);

    const hiccup = sampleMotion("hiccup", 0.8);
    expect(peak(hiccup, (frame) => frame.squash[0])).toBeGreaterThan(1.1);

    const dizzy = sampleMotion("dizzy", 1.8);
    expect(peak(dizzy, rotationAngle)).toBeGreaterThan(10);
  });
});
