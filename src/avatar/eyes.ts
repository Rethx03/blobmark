/**
 * Eye treatment of the mark.
 *
 * The engine projects both eyes as one shape over the body. By default that
 * shape is cut out of the body, so the surface behind the mark shows through.
 * Setting the mode to `fill` keeps the body solid and paints the eyes instead.
 */
export type EyeMode = "cutout" | "fill";

/**
 * Eye appearance:
 *
 * - `{ mode: "cutout" }` (default): transparent holes, the surface behind the
 *   mark shows through;
 * - `{ mode: "fill", color }`: painted eyes. `color` is a `#rrggbb` value and
 *   falls back to `DEFAULT_EYE_COLOR` when omitted or invalid.
 */
export type EyeConfig =
  | { readonly mode: "cutout" }
  | { readonly mode: "fill"; readonly color?: string };

/** Transparent cut-out eyes, the look every mark had before eye fills. */
export const DEFAULT_EYE_CONFIG: EyeConfig = { mode: "cutout" };

/** Paint used by `{ mode: "fill" }` when no valid color is provided. */
export const DEFAULT_EYE_COLOR = "#ffffff";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Resolves the engine paint for the eyes.
 *
 * Returns `undefined` for cut-out eyes and a `#rrggbb` paint for filled eyes,
 * which is what `createAppearance` expects as its second argument.
 */
export const resolveEyeColor = (
  eyes: EyeConfig = DEFAULT_EYE_CONFIG,
): string | undefined => {
  if (eyes.mode === "cutout") {
    return undefined;
  }
  return eyes.color !== undefined && HEX_COLOR.test(eyes.color)
    ? eyes.color
    : DEFAULT_EYE_COLOR;
};
