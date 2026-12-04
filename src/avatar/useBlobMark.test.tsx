// @vitest-environment jsdom
import {
  StrictMode,
  act,
  useEffect,
  useRef,
  type ReactElement,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AvatarAction } from "./actions.js";
import { type BlobMarkController, useBlobMark } from "./useBlobMark.js";
import type { AgentFacts, MarkState } from "./types.js";

/**
 * Regression tests for the action/state precedence of `useBlobMark`.
 *
 * The hook promises that a running behaviour action outranks the `state`
 * option and the `facts`-derived state. These tests render the hook without the
 * canvas, so they stay fast and independent from the engine frame loop.
 */

let container: HTMLDivElement;
let root: Root;

const controllerRef: { current: BlobMarkController | null } = { current: null };

const Harness = ({
  facts,
  surfaceFacts,
  state,
}: {
  readonly facts?: AgentFacts | null;
  readonly surfaceFacts?: AgentFacts | null;
  readonly state?: MarkState;
}): ReactElement => {
  const avatar = useBlobMark({ preset: "classic", facts, surfaceFacts, state });
  controllerRef.current = avatar;
  return <span data-state={avatar.state} />;
};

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

const customAction = (
  returnState: MarkState | undefined,
  steps: AvatarAction["steps"] = [{ state: "happy", durationMs: 100 }],
): AvatarAction => ({
  id: "greet",
  label: "Custom",
  labelZh: "自定义",
  description: "Custom action used by the hook tests.",
  descriptionZh: "测试用的自定义动作。",
  steps,
  ...(returnState === undefined ? {} : { returnState }),
});

describe("useBlobMark actions and state precedence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    controllerRef.current = null;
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

  it("keeps playing when the state option changes mid-action", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play("success");
    });
    expect(controllerRef.current?.state).toBe("finished");

    // The agent pipeline moves on while the action is still at its first step.
    await render(<Harness state="streaming" />);
    expect(controllerRef.current?.state).toBe("finished");

    await advance(1_400);
    expect(controllerRef.current?.state).toBe("happy");
    expect(controllerRef.current?.activeAction?.id).toBe("success");

    await advance(900);
    // The action lands on the newest resting state, not the stale one.
    expect(controllerRef.current?.state).toBe("streaming");
    expect(controllerRef.current?.activeAction).toBeNull();
  });

  it("plays an action started in the same update as a state change", async () => {
    await render(<Harness state="working" />);
    const seen: MarkState[] = [];
    const record = (): void => {
      const next = controllerRef.current?.state;
      if (next !== undefined && seen.at(-1) !== next) seen.push(next);
    };
    record();

    await act(async () => {
      // One event handler: the turn finishes and celebrates at the same time.
      root.render(<Harness state="streaming" />);
      controllerRef.current?.play("success");
    });
    record();
    for (let tick = 0; tick < 12; tick += 1) {
      await advance(320);
      record();
    }

    expect(seen).toEqual(["working", "finished", "happy", "streaming"]);
  });

  it("keeps playing when the derived facts change mid-action", async () => {
    await render(
      <Harness facts={{ isRunning: true, currentActivity: { verb: "coding" } }} />,
    );
    expect(controllerRef.current?.state).toBe("coding");
    await act(async () => {
      controllerRef.current?.play("success");
    });

    await render(
      <Harness facts={{ isRunning: false, currentActivity: { verb: "coding" } }} />,
    );
    expect(controllerRef.current?.state).toBe("finished");

    await advance(2_300);
    expect(controllerRef.current?.state).toBe("idle");
    expect(controllerRef.current?.activeAction).toBeNull();
  });

  it("falls back to the state option when facts are removed", async () => {
    await render(
      <Harness
        state="working"
        facts={{ isRunning: true, currentActivity: { verb: "coding" } }}
      />,
    );
    expect(controllerRef.current?.state).toBe("coding");

    await render(<Harness state="working" />);
    expect(controllerRef.current?.state).toBe("working");

    // The facts interval must not keep applying the stale derivation.
    await advance(3_000);
    expect(controllerRef.current?.state).toBe("working");
  });

  it("treats null facts as absent instead of overriding the state option", async () => {
    await render(
      <Harness
        state="working"
        facts={{ isRunning: true, currentActivity: { verb: "coding" } }}
      />,
    );
    expect(controllerRef.current?.state).toBe("coding");

    await render(<Harness state="working" facts={null} />);
    expect(controllerRef.current?.state).toBe("working");

    await advance(3_000);
    expect(controllerRef.current?.state).toBe("working");
  });

  it("falls back to the preset state when the state option is removed", async () => {
    await render(<Harness state="working" />);
    expect(controllerRef.current?.state).toBe("working");

    await render(<Harness />);
    expect(controllerRef.current?.state).toBe("idle");
  });

  it("falls back when only surface facts disappear", async () => {
    await render(
      <Harness
        state="working"
        surfaceFacts={{ isRunning: true, currentActivity: { verb: "reading" } }}
      />,
    );
    expect(controllerRef.current?.state).toBe("reading");

    await render(<Harness state="working" />);
    expect(controllerRef.current?.state).toBe("working");
  });

  it("lands on the fallback state when facts disappear mid-action", async () => {
    await render(
      <Harness
        state="working"
        facts={{ isRunning: true, currentActivity: { verb: "coding" } }}
      />,
    );
    await act(async () => {
      controllerRef.current?.play("success");
    });
    expect(controllerRef.current?.state).toBe("finished");

    await render(<Harness state="working" />);
    // The action keeps the stage, but the resting state already moved back.
    expect(controllerRef.current?.state).toBe("finished");

    await advance(2_300);
    expect(controllerRef.current?.state).toBe("working");
    expect(controllerRef.current?.activeAction).toBeNull();
  });

  it("still lets setState cancel an action", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play("celebrate");
    });
    expect(controllerRef.current?.state).toBe("celebrate");

    await act(async () => {
      controllerRef.current?.setState("thinking");
    });
    expect(controllerRef.current?.state).toBe("thinking");
    expect(controllerRef.current?.activeAction).toBeNull();

    await advance(5_000);
    expect(controllerRef.current?.state).toBe("thinking");
  });

  it("honours an explicit returnState and keeps it as the resting state", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play(customAction("sleeping"));
    });
    expect(controllerRef.current?.state).toBe("happy");

    await advance(100);
    expect(controllerRef.current?.state).toBe("sleeping");
    expect(controllerRef.current?.activeAction).toBeNull();

    // The next action rest with the state the previous action declared.
    await act(async () => {
      controllerRef.current?.play("nod");
    });
    await advance(850);
    expect(controllerRef.current?.state).toBe("sleeping");
  });

  it("stop() lands on the newest resting state", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play("celebrate");
    });
    await render(<Harness state="streaming" />);
    expect(controllerRef.current?.state).toBe("celebrate");

    await act(async () => {
      controllerRef.current?.stop();
    });
    expect(controllerRef.current?.state).toBe("streaming");
    expect(controllerRef.current?.activeAction).toBeNull();
  });

  it("a second play cancels the first one", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play("celebrate");
    });
    await advance(500);
    await act(async () => {
      controllerRef.current?.play("nod");
    });
    await advance(850);
    expect(controllerRef.current?.state).toBe("working");

    // The cancelled celebrate steps must not fire afterwards.
    await advance(3_000);
    expect(controllerRef.current?.state).toBe("working");
  });

  it("reports the active action in the same tick as play()", async () => {
    await render(<Harness state="working" />);
    let activeId: string | null | undefined;
    let stateDuringPlay: MarkState | undefined;

    await act(async () => {
      controllerRef.current?.play("nod");
      activeId = controllerRef.current?.activeAction?.id;
      stateDuringPlay = controllerRef.current?.state;
    });

    expect(stateDuringPlay).toBe("approving");
    expect(activeId).toBe("nod");
  });

  it("recovers when StrictMode disposes a guarded entrance action", async () => {
    const played = { current: false };
    const identities = new Set<BlobMarkController>();
    const StrictHarness = ({ state }: { readonly state: MarkState }): ReactElement => {
      const avatar = useBlobMark({ preset: "classic", state });
      controllerRef.current = avatar;
      identities.add(avatar);
      const latest = useRef(avatar);
      latest.current = avatar;
      useEffect(() => {
        // A "play on mount" guard: StrictMode re-runs effects, but this one
        // only fires once, so the disposed runner never restarts the action.
        if (played.current) return;
        played.current = true;
        latest.current.play("greet");
      }, []);
      return <span data-state={avatar.state} />;
    };

    await render(
      <StrictMode>
        <StrictHarness state="working" />
      </StrictMode>,
    );
    // The simulated unmount disposed the runner mid-action; the hook must not
    // stay pinned to the action's first frame, and must not replace the
    // controller while doing so.
    expect(identities.size).toBe(1);
    expect(controllerRef.current?.state).toBe("working");
    expect(controllerRef.current?.activeAction).toBeNull();

    await render(
      <StrictMode>
        <StrictHarness state="streaming" />
      </StrictMode>,
    );
    await advance(3_000);
    expect(identities.size).toBe(1);
    expect(controllerRef.current?.state).toBe("streaming");
    expect(controllerRef.current?.activeAction).toBeNull();
  });

  it("clears its timers when unmounted mid-action", async () => {
    await render(<Harness state="working" />);
    await act(async () => {
      controllerRef.current?.play("celebrate");
    });
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    await act(async () => {
      root.unmount();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the controller identity stable across renders", async () => {
    const identities = new Set<BlobMarkController>();
    const Unstable = (): ReactElement => {
      const avatar = useBlobMark({ preset: "classic" });
      controllerRef.current = avatar;
      identities.add(avatar);
      return <span data-state={avatar.state} />;
    };

    await render(<Unstable />);
    await act(async () => {
      controllerRef.current?.play("success");
    });
    expect(controllerRef.current?.props.state).toBe("finished");

    await advance(1_400);
    expect(controllerRef.current?.props.state).toBe("happy");

    await advance(900);
    expect(identities.size).toBe(1);
  });

  it("settles an effect that depends on the controller object", async () => {
    let playCalls = 0;
    let renders = 0;
    const Unstable = (): ReactElement => {
      const avatar = useBlobMark({ preset: "classic" });
      controllerRef.current = avatar;
      renders += 1;
      useEffect(() => {
        // Depending on the whole controller is a common `exhaustive-deps`
        // outcome; a stable controller means it runs exactly once.
        playCalls += 1;
        avatar.play("success");
      }, [avatar]);
      return <span data-state={avatar.state} />;
    };

    await render(<Unstable />);
    await advance(3_000);
    expect(playCalls).toBe(1);
    expect(controllerRef.current?.state).toBe("idle");
    expect(controllerRef.current?.activeAction).toBeNull();

    // Nothing keeps re-rendering after the action settled.
    const settledRenders = renders;
    await advance(3_000);
    expect(playCalls).toBe(1);
    expect(renders).toBe(settledRenders);
  });
});
