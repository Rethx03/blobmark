import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createAvatarActionRunner,
  type AvatarAction,
  type AvatarActionId,
  type AvatarActionRunner,
} from "./actions.js";
import type { BlobMarkHandle } from "./props.js";
import type { MarkCanvasProps } from "./MarkCanvas.js";
import {
  createAvatarConfig,
  type AvatarConfig,
  type AvatarConfigInput,
} from "./presets.js";
import { deriveMarkState } from "./stateModel.js";
import type { AgentFacts, MarkState } from "./types.js";
import type { RefObject } from "react";

export interface UseBlobMarkOptions extends AvatarConfigInput {
  /**
   * Agent facts to derive the state from. When provided, the hook follows the
   * regular `deriveMarkState` rules instead of a fixed `state`.
   *
   * `null` and `undefined` both mean "no facts available": the mark falls back
   * to the `state` option, then to the resolved preset state.
   */
  readonly facts?: AgentFacts | null;
  /** Surface-level facts used when the roster facts are not available. */
  readonly surfaceFacts?: AgentFacts | null;
  /** How often derived state is recomputed, in milliseconds. Defaults to 1000. */
  readonly factsIntervalMs?: number;
  readonly className?: string;
  readonly ariaLabel?: string;
  /** Enable the built-in click/keyboard poke. Defaults to `true`. */
  readonly interactive?: boolean;
}

/**
 * Controller returned by `useBlobMark`.
 *
 * The object is stable for the lifetime of the mounted hook, so it can be kept
 * in dependency arrays; `state`, `activeAction`, `props`, and `config` read the
 * latest values.
 */
export interface BlobMarkController {
  /** Attach to the mark: `<BlobMark {...avatar.props} ref={avatar.ref} />`. */
  readonly props: MarkCanvasProps;
  readonly ref: RefObject<BlobMarkHandle | null>;
  /** The resolved configuration, including the preset values. */
  readonly config: AvatarConfig;
  readonly state: MarkState;
  /** Manually overrides the state and cancels a running action. */
  readonly setState: (state: MarkState) => void;
  /** Plays a named action sequence, then returns to the resting state. */
  readonly play: (action: AvatarActionId | AvatarAction | string) => void;
  /** Cancels the running action and restores the resting state. */
  readonly stop: () => void;
  readonly activeAction: AvatarAction | null;
  readonly poke: (kind: "spin" | "bounce", turns?: number) => void;
  readonly restart: () => void;
}

const resolveInitialState = (input: UseBlobMarkOptions): MarkState =>
  createAvatarConfig(input).state;

/**
 * Manages the state, presets, and behaviour actions of one mark.
 *
 * ```tsx
 * const avatar = useBlobMark({ preset: "mint", facts: agentFacts });
 * return <BlobMark {...avatar.props} ref={avatar.ref} />;
 * ```
 *
 * State precedence, from strongest to weakest:
 * 1. a running behaviour action (it returns to the state below when done);
 * 2. the `facts`-derived state, while facts are provided;
 * 3. the `state` option, applied when it changes;
 * 4. the preset entrance state, or `idle`.
 *
 * When the facts source disappears, the mark returns to 3, then 4, instead of
 * staying on the last derived state.
 *
 * A change to 2 or 3 while an action plays updates the resting state instead of
 * cancelling the action; `setState()` and `stop()` cancel immediately. An action
 * that declares `returnState` makes it the new resting state when it ends.
 */
export const useBlobMark = (
  options: UseBlobMarkOptions = {},
): BlobMarkController => {
  const {
    className,
    ariaLabel,
    facts,
    surfaceFacts,
    factsIntervalMs,
    interactive,
    ...configInput
  } = options;

  const eyeMode = configInput.eyes?.mode;
  const eyeColor =
    configInput.eyes?.mode === "fill" ? configInput.eyes.color : undefined;

  const config = useMemo(
    () => createAvatarConfig(configInput),
    // The config input is a flat bag of primitives.
    [
      configInput.preset,
      configInput.state,
      configInput.shape,
      configInput.color,
      configInput.colorHex,
      configInput.size,
      configInput.paused,
      configInput.followPointer,
      configInput.settleIdle,
      configInput.maxFrameRate,
      configInput.reducedMotion,
      eyeColor,
      eyeMode,
    ],
  );

  const [state, setState] = useState<MarkState>(() => resolveInitialState(options));
  const [activeAction, setActiveAction] = useState<AvatarAction | null>(null);
  const ref = useRef<BlobMarkHandle | null>(null);
  const stateRef = useRef(state);
  /**
   * The state the mark should rest in: the newest `state` option, derived
   * facts, the last manual `setState`, or the `returnState` an action declared
   * when it finished. A running action only borrows the stage, so the resting
   * state is tracked while it plays and re-applied when it ends instead of
   * cancelling it.
   */
  const restingStateRef = useRef<MarkState>(state);
  const actionRef = useRef<AvatarAction | null>(null);
  const activeActionRef = useRef<AvatarAction | null>(activeAction);
  const factsRef = useRef(facts);
  const surfaceFactsRef = useRef(surfaceFacts);
  const runnerRef = useRef<AvatarActionRunner | null>(null);

  stateRef.current = state;
  activeActionRef.current = activeAction;
  factsRef.current = facts;
  surfaceFactsRef.current = surfaceFacts;

  const applyRestingState = useCallback((): void => {
    const resting = restingStateRef.current;
    if (resting === stateRef.current) return;
    stateRef.current = resting;
    setState(resting);
  }, []);

  if (runnerRef.current === null) {
    runnerRef.current = createAvatarActionRunner({
      getBaseState: () => restingStateRef.current,
      // The resting state can move while the action plays, so the runner asks
      // for it again when the action finishes.
      getReturnState: () => restingStateRef.current,
      setState: (next) => {
        stateRef.current = next;
        setState(next);
      },
      onEffect: (effect) => {
        ref.current?.poke(effect);
      },
      onStart: (action) => {
        actionRef.current = action;
        activeActionRef.current = action;
        setActiveAction(action);
      },
      onFinish: (action) => {
        actionRef.current = null;
        activeActionRef.current = null;
        setActiveAction(null);
        // The runner already applied the return state; an action that declares
        // one makes it the new resting state for the following actions.
        if (action.returnState !== undefined) {
          restingStateRef.current = action.returnState;
        }
      },
    });
  }

  useEffect(
    () => () => {
      // `dispose()` only clears the runner's timers. StrictMode runs this
      // cleanup on the simulated unmount while the hook state survives, so the
      // action bookkeeping has to be dropped here as well: a stale non-null
      // `actionRef` would block every resting-state update and freeze the mark
      // on the action's first frame. On a real unmount React ignores the
      // updates below.
      runnerRef.current?.dispose();
      actionRef.current = null;
      activeActionRef.current = null;
      setActiveAction(null);
      applyRestingState();
    },
    [applyRestingState],
  );

  const cancelActiveAction = useCallback(() => {
    runnerRef.current?.stop(false);
    actionRef.current = null;
    activeActionRef.current = null;
    setActiveAction(null);
  }, []);

  const setStateManually = useCallback(
    (next: MarkState) => {
      cancelActiveAction();
      restingStateRef.current = next;
      stateRef.current = next;
      setState(next);
    },
    [cancelActiveAction],
  );

  const play = useCallback((action: AvatarActionId | AvatarAction | string) => {
    runnerRef.current?.play(action);
  }, []);

  const stop = useCallback(() => {
    runnerRef.current?.stop();
    actionRef.current = null;
    activeActionRef.current = null;
    setActiveAction(null);
    // `stop()` restores the state captured when the action started; prefer the
    // newest resting state when the app moved on in the meantime.
    applyRestingState();
  }, [applyRestingState]);

  const poke = useCallback((kind: "spin" | "bounce", turns?: number) => {
    ref.current?.poke(kind, turns);
  }, []);

  const restart = useCallback(() => {
    ref.current?.restart();
  }, []);

  // `null` explicitly means "no facts available", just like `undefined`.
  const hasFacts = facts != null || surfaceFacts != null;
  const explicitState = options.state;
  const fallbackState = explicitState ?? config.state;

  // Keep the hook usable as a controlled state manager: a changed `state`
  // option becomes the resting state. A running action keeps the stage until
  // it ends, matching the documented precedence (an action outranks `state`).
  useEffect(() => {
    if (explicitState === undefined) return;
    restingStateRef.current = explicitState;
    if (actionRef.current !== null) return;
    stateRef.current = explicitState;
    setState(explicitState);
  }, [explicitState]);

  const derive = useCallback(() => {
    const next = deriveMarkState(
      factsRef.current,
      Date.now(),
      surfaceFactsRef.current ?? null,
    );
    restingStateRef.current = next;
    if (actionRef.current !== null) return;
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    if (hasFacts) {
      derive();
      return;
    }
    // The facts source disappeared (or was never present): fall back to the
    // explicit state, then the resolved preset state.
    restingStateRef.current = fallbackState;
    if (actionRef.current !== null) return;
    if (fallbackState === stateRef.current) return;
    stateRef.current = fallbackState;
    setState(fallbackState);
  }, [derive, facts, fallbackState, hasFacts, surfaceFacts]);

  useEffect(() => {
    if (!hasFacts) return;
    const interval = Math.max(250, factsIntervalMs ?? 1000);
    const timer = setInterval(derive, interval);
    return () => clearInterval(timer);
  }, [derive, factsIntervalMs, hasFacts]);

  const props = useMemo<MarkCanvasProps>(
    () => ({ ...config, state, className, ariaLabel, interactive }),
    [ariaLabel, className, config, interactive, state],
  );
  const propsRef = useRef(props);
  const configRef = useRef(config);
  propsRef.current = props;
  configRef.current = config;

  // The controller is stable for the lifetime of the mounted hook: it is held
  // in a ref (not in `useMemo`, whose cache React may discard) and rebuilt only
  // if one of the callbacks below changes identity, so it can never keep a
  // stale closure. The value fields are getters over the current refs.
  const controllerRef = useRef<BlobMarkController | null>(null);
  const controllerCallbacksRef = useRef<readonly unknown[] | null>(null);
  const controllerCallbacks = [play, poke, ref, restart, setStateManually, stop];
  const previousCallbacks = controllerCallbacksRef.current;
  const callbacksChanged =
    previousCallbacks === null ||
    controllerCallbacks.some(
      (callback, index) => !Object.is(callback, previousCallbacks[index]),
    );

  if (controllerRef.current === null || callbacksChanged) {
    controllerRef.current = {
      get props() {
        return propsRef.current;
      },
      ref,
      get config() {
        return configRef.current;
      },
      get state() {
        return stateRef.current;
      },
      setState: setStateManually,
      play,
      stop,
      get activeAction() {
        return activeActionRef.current;
      },
      poke,
      restart,
    };
    controllerCallbacksRef.current = controllerCallbacks;
  }

  return controllerRef.current;
};
