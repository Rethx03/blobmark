import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  createMarkEngineForOptions,
  updateMarkEngine,
  type MarkEngineOptions,
} from "./markEngine.js";
import { DEFAULT_EYE_CONFIG } from "./eyes.js";
import type { BlobMarkHandle, MarkProps } from "./props.js";

const IDLE_SETTLE_MS = 1_400;

/**
 * Props of the engine-backed mark component.
 *
 * `MarkProps` in `props.ts` is the canonical definition; this alias only keeps
 * code that types against the component module compiling.
 */
export type MarkCanvasProps = MarkProps;

const makeId = (rawId: string): string =>
  `motion-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

export const MarkCanvas = forwardRef<
  BlobMarkHandle,
  MarkCanvasProps
>(function MarkCanvas(
  {
    state,
    shape = "blob",
    color = "blue",
    colorHex,
    eyes = DEFAULT_EYE_CONFIG,
    size = 240,
    paused = false,
    followPointer = true,
    settleIdle = true,
    maxFrameRate = 60,
    reducedMotion = false,
    interactive = true,
    className,
    ariaLabel,
  },
  forwardedRef,
) {
  const rawId = useId();
  const id = makeId(rawId);
  const hostRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLSpanElement>(null);
  const engineRef = useRef<ReturnType<typeof createMarkEngineForOptions> | null>(
    null,
  );
  const settleTimerRef = useRef<number | null>(null);
  const latestRef = useRef<MarkEngineOptions | null>(null);

  const currentOptions: MarkEngineOptions = {
    id,
    shape,
    color,
    colorHex,
    eyes,
    state,
    size,
    paused: paused || reducedMotion,
    followPointer,
    reducedMotion,
    maxFrameRate,
  };
  latestRef.current = currentOptions;
  // The engine input is rebuilt each render; depend on the eye primitives so an
  // inline `eyes` object does not retrigger the update effect.
  const eyeMode = eyes.mode;
  const eyeColor = eyes.mode === "fill" ? eyes.color : undefined;

  if (engineRef.current === null) {
    engineRef.current = createMarkEngineForOptions(currentOptions);
  }

  const updateEngine = (): void => {
    engineRef.current?.update(updateMarkEngine(currentOptions));
  };

  const wake = (): void => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const engine = engineRef.current;
    const options = latestRef.current;
    if (engine === null || options === null) return;
    engine.setPlaying(!options.paused);
  };

  const scheduleIdleSettle = (): void => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (!settleIdle || state !== "idle" || paused || reducedMotion) return;
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      engineRef.current?.setPlaying(false);
    }, IDLE_SETTLE_MS);
  };

  const actionPoke = (): void => {
    wake();
    engineRef.current?.poke("bounce");
    scheduleIdleSettle();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLSpanElement>): void => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    actionPoke();
  };

  useImperativeHandle(
    forwardedRef,
    () => ({
      poke(kind, turns) {
        wake();
        engineRef.current?.poke(kind, { turns });
        scheduleIdleSettle();
      },
      restart() {
        wake();
        engineRef.current?.restart();
        scheduleIdleSettle();
      },
    }),
    // `wake` and `scheduleIdleSettle` intentionally read current refs.
    [paused, reducedMotion, settleIdle, state],
  );

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (host === null || canvas === null || engine === null) return;
    const detach = engine.attach({ host, canvas });
    return detach;
  }, []);

  useEffect(() => {
    updateEngine();
    wake();
    scheduleIdleSettle();
    // The engine receives primitives plus appearance/body objects.
  }, [
    color,
    colorHex,
    eyeColor,
    eyeMode,
    followPointer,
    maxFrameRate,
    paused,
    reducedMotion,
    settleIdle,
    shape,
    size,
    state,
  ]);

  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    },
    [],
  );

  return (
    <span
      aria-label={ariaLabel ?? `Blobmark avatar, ${state}`}
      className={[
        "blob-mark",
        "blob-mark--canvas",
        interactive ? "blob-mark--interactive" : undefined,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-mark-state={state}
      onClick={interactive ? actionPoke : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      ref={hostRef}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      style={{ height: size, width: size }}
    >
      <span aria-hidden="true" className="blob-mark__canvas" ref={canvasRef} />
    </span>
  );
});


