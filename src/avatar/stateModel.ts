import { MARK_STATE_GROUPS } from "./types.js";
import type {
  ActivityVerb,
  AgentFacts,
  MarkState,
  TurnSettlement,
} from "./types.js";

export const SETTLEMENT_VISIBLE_MS = 8_000;

export const ACTIVITY_TO_STATE: Readonly<
  Record<ActivityVerb, MarkState>
> = {
  thinking: "thinking",
  searching: "searching",
  browsing: "reading",
  reading: "reading",
  connecting: "orbit",
  writing: "writing",
  coding: "coding",
  generating: "progress",
  "running-commands": "running",
  "on-its-computer": "computing",
  "on-your-computer": "controlling",
  working: "working",
  messaging: "sending",
  sending: "sending",
  waiting: "waiting",
};

/**
 * Maps a possibly-external activity verb onto a playable state.
 *
 * Facts can come from IPC or parsed JSON, so the verb is not guaranteed to be a
 * declared key. Only own properties of the table count: inherited keys such as
 * `constructor` or `__proto__` must never become a mark state.
 */
const activityState = (verb: ActivityVerb | undefined): MarkState => {
  if (verb === undefined) return "working";
  const next = Object.prototype.hasOwnProperty.call(ACTIVITY_TO_STATE, verb)
    ? ACTIVITY_TO_STATE[verb]
    : undefined;
  return next ?? "working";
};

const settlementState = (
  settlement: TurnSettlement | null | undefined,
  nowMs: number,
): MarkState | null => {
  if (settlement === null || settlement === undefined) return null;
  if (nowMs >= settlement.settledAtMs + SETTLEMENT_VISIBLE_MS) return null;
  if (settlement.outcome === "success") return "finished";
  if (settlement.outcome === "error") return "failed";
  return null;
};

/**
 * Behavioral derivation of the active mark state:
 * active work wins, then a recent settlement, then the fallback surface.
 */
export const deriveMarkState = (
  agent: AgentFacts | null | undefined,
  nowMs: number,
  surfaceFacts: AgentFacts | null = null,
): MarkState => {
  if (agent !== null && agent !== undefined) {
    if (agent.isRunning === true || agent.isComposingMessage === true) {
      if (agent.isStreaming === true) return "streaming";
      return activityState(agent.currentActivity?.verb);
    }
    if (agent.awaitingUserResponse === true) return "blocked";
    const settled = settlementState(agent.lastTurnSettlement, nowMs);
    if (settled !== null) return settled;
  }

  if (surfaceFacts !== null && surfaceFacts !== undefined) {
    if (surfaceFacts.isRunning === true || surfaceFacts.isComposingMessage === true) {
      if (surfaceFacts.isStreaming === true) return "streaming";
      return activityState(surfaceFacts.currentActivity?.verb);
    }
    if (surfaceFacts.awaitingUserResponse === true) return "blocked";
    const settled = settlementState(surfaceFacts.lastTurnSettlement, nowMs);
    if (settled !== null) return settled;
  }

  return "idle";
};

/**
 * Every playable state, deduplicated, in the order the UI groups present them.
 *
 * Deduplication is deliberate: a state promoted from `Lab` into a product group
 * may briefly appear in both, and the UI iterates this list directly.
 */
export const listMarkStates = (): MarkState[] => [
  ...new Set(MARK_STATE_GROUPS.flatMap((group) => group.states)),
];

