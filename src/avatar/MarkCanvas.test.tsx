// @vitest-environment jsdom
import { act } from "react";
import type { ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarkCanvas } from "./MarkCanvas.js";

interface FakeEngine {
  attach: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  setState: ReturnType<typeof vi.fn>;
  setBody: ReturnType<typeof vi.fn>;
  setPlaying: ReturnType<typeof vi.fn>;
  setExpression: ReturnType<typeof vi.fn>;
  blink: ReturnType<typeof vi.fn>;
  look: ReturnType<typeof vi.fn>;
  restart: ReturnType<typeof vi.fn>;
  poke: ReturnType<typeof vi.fn>;
  gaze: ReturnType<typeof vi.fn>;
}

const engineMock = vi.hoisted(() => {
  const engines: FakeEngine[] = [];
  const createMarkEngineForOptions = vi.fn(() => {
    const engine = {
      attach: vi.fn(() => () => {}),
      update: vi.fn(),
      setState: vi.fn(),
      setBody: vi.fn(),
      setPlaying: vi.fn(),
      setExpression: vi.fn(),
      blink: vi.fn(),
      look: vi.fn(),
      restart: vi.fn(),
      poke: vi.fn(),
      gaze: vi.fn(),
    };
    engines.push(engine);
    return engine;
  });
  return { engines, createMarkEngineForOptions };
});

vi.mock("./markEngine.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./markEngine.js")>();
  return {
    ...actual,
    createMarkEngineForOptions: engineMock.createMarkEngineForOptions,
  };
});

let container: HTMLDivElement;
let root: Root;

const render = async (element: ReactElement): Promise<void> => {
  await act(async () => {
    root.render(element);
  });
};

const advance = async (ms: number): Promise<void> => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
};

const latestEngine = (): FakeEngine => {
  const engine = engineMock.engines.at(-1);
  if (engine === undefined) throw new Error("engine was not created");
  return engine;
};

const hostElement = (): HTMLSpanElement => {
  const host = container.querySelector<HTMLSpanElement>(".blob-mark");
  if (host === null) throw new Error("mark host was not rendered");
  return host;
};

describe("MarkCanvas lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    engineMock.engines.length = 0;
    engineMock.createMarkEngineForOptions.mockClear();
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

  it("wakes on mount and settles an idle mark after 1.4 s", async () => {
    await render(<MarkCanvas state="idle" />);
    const engine = latestEngine();

    expect(engine.attach).toHaveBeenCalledTimes(1);
    expect(engine.setPlaying).toHaveBeenLastCalledWith(true);

    await advance(1_399);
    expect(engine.setPlaying).toHaveBeenLastCalledWith(true);

    await advance(1);
    expect(engine.setPlaying).toHaveBeenLastCalledWith(false);
    expect(hostElement().dataset.markState).toBe("idle");
  });

  it("does not settle a mark that is not idle", async () => {
    await render(<MarkCanvas state="working" />);
    const engine = latestEngine();

    await advance(5_000);
    expect(engine.setPlaying).not.toHaveBeenCalledWith(false);
  });

  it("wakes and re-schedules the settle after a click", async () => {
    await render(<MarkCanvas state="idle" />);
    const engine = latestEngine();
    await advance(1_400);
    expect(engine.setPlaying).toHaveBeenLastCalledWith(false);

    await act(async () => {
      hostElement().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(engine.poke).toHaveBeenCalledWith("bounce");
    expect(engine.setPlaying).toHaveBeenLastCalledWith(true);

    await advance(1_400);
    expect(engine.setPlaying).toHaveBeenLastCalledWith(false);
  });

  it("exposes a keyboard activation for interactive marks", async () => {
    await render(<MarkCanvas state="working" ariaLabel="Coding agent" />);
    const engine = latestEngine();
    const host = hostElement();

    expect(host.getAttribute("role")).toBe("button");
    expect(host.getAttribute("tabindex")).toBe("0");
    expect(host.getAttribute("aria-label")).toBe("Coding agent");

    await act(async () => {
      host.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
      );
    });
    expect(engine.poke).toHaveBeenCalledWith("bounce");
  });

  it("passes the resolved options to the engine", async () => {
    await render(
      <MarkCanvas
        state="coding"
        shape="star"
        color="violet"
        size={64}
        paused
        followPointer={false}
      />,
    );

    expect(engineMock.createMarkEngineForOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        shape: "star",
        color: "violet",
        state: "coding",
        size: 64,
        paused: true,
        followPointer: false,
        reducedMotion: false,
        maxFrameRate: 60,
      }),
    );
    expect(latestEngine().update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "star6",
        state: "coding",
        isPlaying: false,
      }),
    );
  });

  it("stays decorative when interactive is disabled", async () => {
    await render(<MarkCanvas state="idle" interactive={false} />);
    const engine = latestEngine();
    const host = hostElement();

    expect(host.getAttribute("role")).toBe("img");
    expect(host.getAttribute("tabindex")).toBeNull();
    expect(host.className).not.toContain("blob-mark--interactive");

    await act(async () => {
      host.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      host.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
      );
    });
    expect(engine.poke).not.toHaveBeenCalled();
  });
});
