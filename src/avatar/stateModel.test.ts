import { describe, expect, it } from "vitest";
import {
  ACTIVITY_TO_STATE,
  SETTLEMENT_VISIBLE_MS,
  deriveMarkState,
  listMarkStates,
} from "./stateModel.js";
import { MARK_STATE_GROUPS, type ActivityVerb } from "./types.js";

describe("deriveMarkState", () => {
  it("defaults to idle", () => {
    expect(deriveMarkState(null, 1_000)).toBe("idle");
    expect(deriveMarkState({}, 1_000)).toBe("idle");
  });

  it("gives streaming precedence over the activity verb", () => {
    expect(
      deriveMarkState(
        {
          isRunning: true,
          isStreaming: true,
          currentActivity: { verb: "coding" },
        },
        1_000,
      ),
    ).toBe("streaming");
  });

  it("maps activity verbs", () => {
    expect(ACTIVITY_TO_STATE.searching).toBe("searching");
    expect(ACTIVITY_TO_STATE.connecting).toBe("orbit");
    expect(ACTIVITY_TO_STATE["on-your-computer"]).toBe("controlling");
    expect(
      deriveMarkState(
        {
          isRunning: true,
          currentActivity: { verb: "reading" },
        },
        1_000,
      ),
    ).toBe("reading");
  });

  it("falls back to working for unknown or inherited activity verbs", () => {
    // Facts can come from IPC/JSON and are not guaranteed to be declared.
    const unknownVerbs = ["teleporting", "__proto__", "constructor", "toString"];
    for (const verb of unknownVerbs) {
      const facts = {
        isRunning: true,
        currentActivity: { verb: verb as ActivityVerb },
      };
      expect(deriveMarkState(facts, 1_000), verb).toBe("working");
      expect(
        deriveMarkState(null, 1_000, facts),
        `surface: ${verb}`,
      ).toBe("working");
    }
  });

  it("shows a recent successful settlement for eight seconds", () => {
    const settledAtMs = 10_000;
    expect(
      deriveMarkState(
        {
          lastTurnSettlement: { outcome: "success", settledAtMs },
        },
        settledAtMs + SETTLEMENT_VISIBLE_MS - 1,
      ),
    ).toBe("finished");
    expect(
      deriveMarkState(
        {
          lastTurnSettlement: { outcome: "success", settledAtMs },
        },
        settledAtMs + SETTLEMENT_VISIBLE_MS,
      ),
    ).toBe("idle");
  });

  it("lists every grouped state exactly once", () => {
    const states = listMarkStates();

    expect(new Set(states).size).toBe(states.length);
    for (const group of MARK_STATE_GROUPS) {
      for (const state of group.states) {
        expect(states).toContain(state);
      }
    }
  });

  it("uses surface facts only while the primary agent is idle", () => {
    expect(
      deriveMarkState(
        {},
        1_000,
        {
          isRunning: true,
          currentActivity: { verb: "thinking" },
        },
      ),
    ).toBe("thinking");
    expect(
      deriveMarkState(
        {
          isRunning: true,
          currentActivity: { verb: "coding" },
        },
        1_000,
        {
          isRunning: true,
          currentActivity: { verb: "thinking" },
        },
      ),
    ).toBe("coding");
  });
});

