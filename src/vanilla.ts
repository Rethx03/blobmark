/**
 * React-free entry point.
 *
 * Use it for vanilla DOM mounting, for other frameworks, or to read the
 * catalogs and presets without pulling React into the bundle.
 *
 * ```ts
 * import { mountBlobMark, AVATAR_PRESETS } from "blobmark/vanilla";
 * import "blobmark/style.css";
 * ```
 */

// ---- Vanilla DOM mounting --------------------------------------------------
export { mountBlobMark } from "./avatar/vanilla.js";
export type {
  MountAvatarOptions,
  MountedBlobMark,
} from "./avatar/vanilla.js";

// ---- Presets and configuration --------------------------------------------
export {
  AVATAR_PRESETS,
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_PRESET_ID,
  createAvatarConfig,
  listAvatarPresets,
  resolveAvatarPreset,
} from "./avatar/presets.js";
export type {
  AvatarConfig,
  AvatarConfigInput,
  AvatarPreset,
  AvatarPresetDefinition,
  AvatarPresetId,
} from "./avatar/presets.js";
export {
  DEFAULT_EYE_COLOR,
  DEFAULT_EYE_CONFIG,
  resolveEyeColor,
} from "./avatar/eyes.js";
export type { EyeConfig, EyeMode } from "./avatar/eyes.js";

// ---- Behaviour actions -----------------------------------------------------
export {
  AVATAR_ACTIONS,
  DEFAULT_ACTION_ID,
  DEFAULT_ACTION_STEP_MS,
  actionDurationMs,
  createAvatarActionRunner,
  listAvatarActions,
  resolveAvatarAction,
} from "./avatar/actions.js";
export type {
  AvatarAction,
  AvatarActionDefinition,
  AvatarActionEffect,
  AvatarActionId,
  AvatarActionRunner,
  AvatarActionRunnerOptions,
  AvatarActionStep,
} from "./avatar/actions.js";

// ---- State derivation ------------------------------------------------------
export {
  ACTIVITY_TO_STATE,
  SETTLEMENT_VISIBLE_MS,
  deriveMarkState,
  listMarkStates,
} from "./avatar/stateModel.js";

// ---- Catalogs and types ----------------------------------------------------
export { COLOR_OPTIONS, MARK_STATE_GROUPS, SHAPE_OPTIONS } from "./avatar/types.js";
export type {
  ActivityVerb,
  AgentFacts,
  BotColor,
  BotShape,
  MarkState,
  TurnSettlement,
} from "./avatar/types.js";

// ---- Engine primitives -----------------------------------------------------
export {
  canonicalBody,
  createAppearance,
  createMarkEngine,
  defaultFill,
} from "./engine/mark-engine.js";
export type {
  MarkAppearance,
  MarkEngine,
  MarkEngineInput,
} from "./engine/mark-engine.js";
export {
  createMarkEngineForOptions,
  resolveColorHex,
  updateMarkEngine,
} from "./avatar/markEngine.js";
export type { MarkEngineOptions } from "./avatar/markEngine.js";
