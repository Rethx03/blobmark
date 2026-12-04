import type { EyeConfig } from "./eyes.js";
import type { BotColor, BotShape, MarkState } from "./types.js";

/**
 * Props of the mark component.
 *
 * The appearance keys map 1:1 onto `AvatarConfig`, so a resolved config can be
 * spread straight into the component:
 *
 * ```tsx
 * <BlobMark {...createAvatarConfig({ preset: "mint" })} />
 * ```
 */
export interface MarkProps {
  /** Symbolic motion state driven by the agent lifecycle. */
  readonly state: MarkState;
  /** Body silhouette. Defaults to `blob`. */
  readonly shape?: BotShape;
  /** Palette ink. Defaults to `blue`. */
  readonly color?: BotColor;
  /** Custom `#rrggbb` ink that overrides `color`. */
  readonly colorHex?: string;
  /**
   * Eye treatment: transparent cut-outs (default) or a painted fill.
   *
   * ```tsx
   * <BlobMark {...config} eyes={{ mode: "fill", color: "#ffd166" }} />
   * ```
   */
  readonly eyes?: EyeConfig;
  /** Rendered size in CSS pixels. Defaults to 240. */
  readonly size?: number;
  /** Freeze the current pose. */
  readonly paused?: boolean;
  /** Let the eyes track the pointer inside the element. */
  readonly followPointer?: boolean;
  /** Freeze the mark after 1.4 s of idle. */
  readonly settleIdle?: boolean;
  /** Rendering frame cap. */
  readonly maxFrameRate?: 30 | 60;
  /** Render an already-settled static frame and stop the loop. */
  readonly reducedMotion?: boolean;
  /**
   * Respond to clicks, taps, and Enter/Space with a bounce poke. Defaults to
   * `true`; set to `false` for a decorative, non-interactive mark.
   */
  readonly interactive?: boolean;
  /** Extra class names for the host element. */
  readonly className?: string;
  /** Accessible name; defaults to `Blobmark avatar, <state>`. */
  readonly ariaLabel?: string;
}

/** Imperative accents exposed through the component ref. */
export interface BlobMarkHandle {
  /** Adds a transient bounce or spin on top of the current motion. */
  poke(kind: "spin" | "bounce", turns?: number): void;
  /** Restarts the active clip from its first frame. */
  restart(): void;
}
