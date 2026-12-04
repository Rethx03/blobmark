// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountBlobMark, type MountedBlobMark } from "./vanilla.js";

let container: HTMLDivElement;
let mark: MountedBlobMark | null = null;

const host = (): HTMLSpanElement => {
  const element = container.querySelector<HTMLSpanElement>(".blob-mark");
  if (element === null) throw new Error("mark host was not mounted");
  return element;
};

describe("mountBlobMark", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    mark?.destroy();
    mark = null;
    container.remove();
    vi.useRealTimers();
  });

  it("mounts a preset into the target and mirrors it in the DOM", () => {
    mark = mountBlobMark(container, {
      preset: "mint",
      size: 120,
      ariaLabel: "Mint agent",
    });

    expect(container.querySelector(".blob-mark")).toBe(mark.element);
    expect(mark.config.color).toBe("green");
    expect(mark.config.size).toBe(120);
    expect(mark.element.dataset.markState).toBe("idle");
    expect(mark.element.getAttribute("aria-label")).toBe("Mint agent");
    expect(mark.element.style.width).toBe("120px");
    // Interactive by default: a real button with keyboard activation.
    expect(mark.element.getAttribute("role")).toBe("button");
    expect(mark.element.tabIndex).toBe(0);
    expect(mark.element.className).toContain("blob-mark--interactive");
  });

  it("renders the engine scene into the canvas", () => {
    mark = mountBlobMark(container, { preset: "classic", size: 96 });
    expect(mark.element.querySelector("svg")).not.toBeNull();
  });

  it("settles an idle mark after 1.4 s without input", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const setPlaying = vi.spyOn(mark.engine, "setPlaying");

    vi.advanceTimersByTime(1_399);
    expect(setPlaying).not.toHaveBeenCalledWith(false);

    vi.advanceTimersByTime(1);
    expect(setPlaying).toHaveBeenLastCalledWith(false);
  });

  it("wakes and re-schedules the settle after a shape change", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const setPlaying = vi.spyOn(mark.engine, "setPlaying");

    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);

    mark.setShape("star");
    expect(mark.config.shape).toBe("star");
    expect(setPlaying).toHaveBeenLastCalledWith(true);

    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);
  });

  it("settles again after a manual blink or look", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const setPlaying = vi.spyOn(mark.engine, "setPlaying");
    vi.advanceTimersByTime(1_400);

    mark.blink();
    expect(setPlaying).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);

    mark.look("left");
    expect(setPlaying).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);
  });

  it("settles again after a color change or gaze update", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const setPlaying = vi.spyOn(mark.engine, "setPlaying");
    vi.advanceTimersByTime(1_400);

    mark.setColor("violet");
    expect(mark.config.color).toBe("violet");
    expect(setPlaying).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);

    mark.gaze([0.5, -0.25]);
    expect(setPlaying).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1_400);
    expect(setPlaying).toHaveBeenLastCalledWith(false);
  });

  it("pokes on click and keyboard activation", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const poke = vi.spyOn(mark.engine, "poke");

    host().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(poke).toHaveBeenCalledWith("bounce");

    host().dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: " " }),
    );
    expect(poke).toHaveBeenCalledTimes(2);
  });

  it("can mount a decorative mark without activation handlers", () => {
    mark = mountBlobMark(container, { preset: "classic", interactive: false });
    const poke = vi.spyOn(mark.engine, "poke");

    expect(mark.element.getAttribute("role")).toBe("img");
    expect(mark.element.hasAttribute("tabindex")).toBe(false);
    expect(mark.element.className).not.toContain("blob-mark--interactive");

    host().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    host().dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
    );
    expect(poke).not.toHaveBeenCalled();
  });

  it("removes the element and stops playback on destroy", () => {
    mark = mountBlobMark(container, { preset: "classic" });
    const setPlaying = vi.spyOn(mark.engine, "setPlaying");
    const element = mark.element;

    mark.destroy();
    expect(setPlaying).toHaveBeenLastCalledWith(false);
    expect(element.isConnected).toBe(false);
    expect(container.querySelector(".blob-mark")).toBeNull();
    mark = null;
  });
});
