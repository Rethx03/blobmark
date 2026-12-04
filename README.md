# Blobmark

[English](README.md) | [简体中文](README.zh-CN.md)

Blobmark is an animated agent avatar and npm library. The package ships
ready-made looks, appearance configuration, and behaviour actions, so another
project can render the moving mark with a single import.

The repository also contains the interactive control surface used to design and
inspect every shape, color, and state.

## Screenshots

![Blobmark desktop interface](docs/screenshots/desktop.png)

## Features

- 59 animation states grouped by lifecycle, reactions, morphs, product, brand, and lab
- 28 procedural body shapes
- Lab: ghost/cookie bodies and sneeze/shiver/stretch/doze/pace/wink behaviours
- 11 preset ink colors plus custom hex colors
- 10 named presets that combine shape, ink, and an entrance state
- 14 behaviour actions with timing, chaining, and automatic return to rest
- React component and hook, plus a React-free DOM mount controller
- State-aware clips, facial presets, morphs, and bridge transitions
- Pointer-following gaze, blinking, squash, bob, spin, and poke effects
- Idle settling, reduced-motion support, and 30/60 FPS limits
- ESM + CJS builds, strict type declarations, and a shipped stylesheet
- Responsive, bilingual English and Chinese demo interface

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` to use the built package (it targets ES2020)
- React `>=18.3` (peer dependency, only for the React entry point)

For development and tests, use Node `^22.12.0`, `^24.0.0`, or `>=26.0.0`
(vitest 5 requires it; Node 24 is the development version used by this
repository) and npm 10.9 or newer.

## Install the package

The package is consumed like any other dependency. Three ways to install it:

```bash
# From a local checkout
npm install ../blobmark

# From a packed tarball (works without a registry)
npm pack                # creates blobmark-0.4.0.tgz
npm install ./blobmark-0.4.0.tgz

# From a registry, after publishing
npm install blobmark
```

The stylesheet is part of the package and must be imported once:

```ts
import "blobmark/style.css";
```

### React

```tsx
import {
  BlobMark,
  createAvatarConfig,
  useBlobMark,
  type AgentFacts,
} from "blobmark";
import "blobmark/style.css";

export function AgentAvatar({ facts }: { facts: AgentFacts }) {
  const avatar = useBlobMark({ preset: "mint", size: 160, facts });

  return (
    <div>
      <BlobMark {...avatar.props} ref={avatar.ref} />
      <button onClick={() => avatar.play("celebrate")}>Celebrate</button>
      <button onClick={() => avatar.poke("bounce")}>Poke</button>
      <button onClick={() => avatar.setState("thinking")}>Think</button>
    </div>
  );
}
```

Without the hook, the component is fully controlled:

```tsx
import { BlobMark, createAvatarConfig } from "blobmark";

const config = createAvatarConfig({ preset: "ghost", size: 96 });

<BlobMark {...config} state="listening" followPointer />;
```

The imperative handle exposes the low-level accents:

```tsx
const mark = useRef<BlobMarkHandle>(null);

mark.current?.poke("bounce");
mark.current?.poke("spin", 2);
mark.current?.restart();
```

### Presets and configuration

Presets are plain data, so they can drive galleries and pickers. Each preset
bundles a body shape, an ink color, and an entrance state.

```ts
import {
  AVATAR_PRESETS,
  createAvatarConfig,
  listAvatarPresets,
  type AvatarConfig,
} from "blobmark";

const presetIds = Object.keys(AVATAR_PRESETS);
// classic, midnight, ember, mint, neon, ghost, cookie, starlight, sunset, brand

const config: AvatarConfig = createAvatarConfig({
  preset: "sunset", // shape + color + colorHex + initial state
  size: 180, // explicit values win over the preset
  followPointer: true,
});

// Every key maps 1:1 onto a component prop:
<BlobMark {...config} />;
```

Available configuration: `state`, `shape`, `color`, `colorHex`, `eyes`, `size`,
`paused`, `followPointer`, `settleIdle`, `maxFrameRate` (`30 | 60`), and
`reducedMotion`. `followPointer` tracks the pointer while it is inside the host
element.

The mark is interactive by default: clicking, tapping, or pressing Enter/Space
plays a bounce poke (`role="button"`). Pass `interactive={false}` to render a
decorative `role="img"` mark with no built-in activation behaviour. Do this when
the mark sits inside your own button or menu item, so the surrounding control
keeps a single focus target and owns the activation.

> Compatibility note: interactive marks now expose `role="button"` instead of
> the previous always-`img` role. Pass `interactive={false}` to keep the
> decorative semantics and the original snapshot output.

Eyes are transparent cut-outs by default. They can also be painted, with an
optional `#rrggbb` color (white when omitted):

```tsx
// Transparent cut-outs: the surface behind the mark shows through.
<BlobMark {...config} eyes={{ mode: "cutout" }} />;

// Painted eyes, defaulting to white.
<BlobMark {...config} eyes={{ mode: "fill", color: "#ffd166" }} />;
```

### Behaviour actions

Actions are short motion sequences with timing. The runner plays them on top of
the resting state and returns to the resting state when it ends, so an
agent-driven state never gets lost.

While an action is playing it outranks every other state source. A changed
`state` option or a new `facts`-derived state during playback becomes the new
resting state and is applied when the action ends, instead of cancelling it. An
action that declares `returnState` makes that state the new resting state.
`avatar.setState(...)` and `avatar.stop()` still cancel immediately.

These precedence rules belong to `useBlobMark`; `mountBlobMark` keeps its own
`config.state` as the base state.

The controller returned by `useBlobMark` is stable across renders, so depending
on it (or on `avatar.play`) is safe. Do not call `play` from an effect that
depends on `avatar.state`, `avatar.activeAction`, or `avatar.props`: those change
while an action plays, so the effect would replay it.

```ts
import { AVATAR_ACTIONS, actionDurationMs, resolveAvatarAction } from "blobmark";

// greet, nod, celebrate, spin, think, search, code, success, failure,
// sleep, wake, alert, dance, listen
const action = resolveAvatarAction("success");
actionDurationMs(action); // total playback time in ms

const avatar = useBlobMark({ preset: "classic" });
avatar.play("success"); // plays finished → happy → idle
avatar.stop(); // cancels and restores the resting state
```

For non-React code the same scheduler is exported:

```ts
import { createAvatarActionRunner } from "blobmark/vanilla";

const runner = createAvatarActionRunner({
  getBaseState: () => mark.config.state,
  setState: (state) => mark.setState(state),
  onEffect: (kind) => mark.poke(kind),
});

runner.play("celebrate");
```

### Agent-driven state

Pass `AgentFacts` to the hook (or call `deriveMarkState` yourself) to follow the
agent lifecycle automatically. The derived state wins over the `state` option;
actions temporarily override both and return to the derived state when they end.

```ts
import { deriveMarkState } from "blobmark";

const state = deriveMarkState(agentFacts, Date.now(), surfaceFacts);
```

### Vanilla DOM, other frameworks

The `./vanilla` entry point has no React dependency and mounts the mark into any
element. It is suitable for Vue, Svelte, Angular, plain HTML, or a browser
extension.

```ts
import { mountBlobMark } from "blobmark/vanilla";
import "blobmark/style.css";

const mark = mountBlobMark("#stage", {
  preset: "ember",
  size: 200,
  followPointer: true,
});

mark.play("dance");
mark.setState("working");
mark.setShape("star");
mark.setColor("violet");
mark.poke("spin");
mark.destroy();
```

Reduced motion is detected automatically in the vanilla controller; override it
with `reducedMotion: false`.

### Low-level engine

Both entry points export the runtime primitives, for custom renderers or
non-DOM environments:

```ts
import {
  canonicalBody,
  createAppearance,
  createMarkEngine,
} from "blobmark/vanilla";
```

### Package exports

| Import                        | Contents                                                             |
| ----------------------------- | -------------------------------------------------------------------- |
| `blobmark`          | React component, hook, presets, actions, catalogs, engine primitives |
| `blobmark/vanilla`  | DOM mounting, presets, actions, catalogs, engine – no React           |
| `blobmark/style.css`| Component stylesheet                                                 |

The catalogs are exported as values for building your own UI:
`SHAPE_OPTIONS` (28), `COLOR_OPTIONS` (11 + hex), `MARK_STATE_GROUPS` (59),
`ACTIVITY_TO_STATE`, and `listMarkStates()`.

### Server rendering

`BlobMark` paints the real engine only in the browser; on the server it
renders the sized host element and hydrates on the client. In React Server
Component frameworks, use `BlobMark` inside a client component.

The data exports (presets, actions, catalogs, `deriveMarkState`) have no browser
dependency and are safe to use on the server.

### Migrating from 0.2.x

0.3.0 deletes the readable reconstruction renderer, so every surface now draws
through the standalone Mark engine. Removed exports and their replacements:

| Removed in 0.3.0                                                                                            | What to use instead                                              |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `SvgBlobMark`, `SvgMark`                                                                                    | `BlobMark`, which is engine-backed                               |
| `MarkMotionEngine`, `MarkMotionInput`                                                                       | none: motion is internal to `createMarkEngine`                   |
| `MOTION_CLIPS`, `STATE_DEFINITIONS`, `STANDARD_EASE`, `clipProfile`, `Ease`, `MotionClip`, `StateDefinition` | none: clips and states are engine data, not public API           |
| `MarkProps.onFrame`, and its payload type `MarkVisualState`                                                 | no per-frame callback: drive state with `useBlobMark` or `state` |
| `getShapeGeometry`, `getShapeExtent`, `ShapeGeometry`                                                       | none: bodies come from the engine's own geometry                 |
| `LAB_FORMS`, `getLabForm`, `buildFormPath`, `sampleLabRadius`, `LabForm`, `LabFormEngine`, `LabFormMetrics` | none: lab behaviours are engine data                             |
| `Face`, `Morph` types                                                                                       | none: the engine owns faces and morphs internally                |

The reconstruction, lab, and animation-clip layer went with them. The table
covers every removed name that 0.2.x exported from the package entries
(`blobmark` and `blobmark/vanilla`). `reconstruction/` and the other internal
modules were never reachable through an entry point, so their helper exports
went away with the layer without being listed one by one. `MarkProps` and
`BlobMarkHandle` were not removed: `SvgMark.tsx` declared them in 0.2.x, and
they now live in `props.ts`.

The data exports (`MARK_STATE_GROUPS`, `listMarkStates()`, presets, actions,
`deriveMarkState`) and the engine primitives (`createMarkEngine`,
`canonicalBody`, `createAppearance`, `defaultFill`) are unchanged.

## Run the demo locally

```bash
npm install
npm run dev
```

Vite starts the demo at `http://127.0.0.1:4173`.

## Scripts

| Command                  | Purpose                                                         |
| ------------------------ | --------------------------------------------------------------- |
| `npm run dev`            | Demo dev server                                                 |
| `npm run build`          | Type-check, then build the package into `dist/`                 |
| `npm run build:lib`      | Package build only (Vite entries, declarations, assets)         |
| `npm run build:demo`     | Build the demo into `demo-dist/`                                |
| `npm run check`          | `tsc --noEmit`                                                  |
| `npm test`               | Vitest suite                                                    |
| `npm run preview`        | Preview the built demo                                          |
| `npm run verify:package` | Pack, install into a throwaway consumer, check ESM/CJS/types/CSS |

`npm run verify:package` is the end-to-end guard: it packs the tarball, installs
it into `.package-check/consumer/node_modules`, server-renders the React
component, requires the CJS entry, imports the React-free entry, and type-checks
a strict `nodenext` consumer against the published declarations.

## Package layout

```text
dist/
├─ index.js / index.cjs        React entry
├─ vanilla.js / vanilla.cjs    React-free entry
├─ avatar.css                  component stylesheet (blobmark/style.css)
└─ types/                      declaration tree for both entries
```

The standalone engine is bundled into a shared chunk that both entries import.

## Project structure

```text
src/
├─ index.ts                   React package entry
├─ vanilla.ts                 React-free package entry
├─ avatar/
│  ├─ index.ts                public API barrel
│  ├─ types.ts                shapes, colors, and state catalogs
│  ├─ props.ts                component props and imperative handle
│  ├─ presets.ts              named looks and resolved configuration
│  ├─ actions.ts              behaviour action catalog and runner
│  ├─ useBlobMark.ts          React hook for state, presets, and actions
│  ├─ vanilla.ts              React-free DOM mount controller
│  ├─ avatar.css              component stylesheet
│  ├─ stateModel.ts           agent facts to symbolic mark state
│  ├─ markEngine.ts           typed adapter for the standalone engine
│  └─ MarkCanvas.tsx          React lifecycle and browser attachment
├─ engine/                    standalone Mark engine runtime and typings
├─ App.tsx                    interactive demo control surface
├─ i18n.ts                    English and Chinese demo copy
└─ styles.css                 demo layout; imports avatar.css

scripts/
├─ build-assets.mjs           copies engine typings and stylesheet into dist
└─ verify-package.mjs         end-to-end package verification
```

## State derivation

```ts
const state = deriveMarkState(agentFacts, Date.now(), surfaceFacts);
```

The derivation works as follows:

1. Running or composing agents use `streaming` or the current activity mapping.
2. `awaitingUserResponse` maps to `blocked`.
3. A recent successful or failed turn remains visible for eight seconds.
4. Roster facts take precedence over surface facts.
5. Otherwise, the mark returns to `idle`.

## Engine architecture

The state scheduler, clip sampler, facial state machine, morph springs, gaze
smoothing, and SVG projection are documented in
[`docs/mark-engine.zh-CN.md`](docs/mark-engine.zh-CN.md).

## Publishing

The package is intentionally marked `"private": true` so it cannot be published
by accident. To publish it:

1. Remove the `"private"` field from `package.json`.
2. Set `"license"`, `"repository"`, and `"author"` to match your project.
3. Run `npm publish` (the `prepublishOnly` script builds, tests, and verifies the
   tarball first).

Until then, install it with a local path or the packed tarball shown above.
