import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
} from "react";
import { BotEngine, hexToRGB } from "./engine";
import { resolveOutfit } from "./outfits";
import type {
  AvatarProps,
  AvatarHandle,
  BotEmoteName,
  RGB,
  EyeShape,
} from "./types";

/**
 * Calculates smooth normalized gaze angles (-1..1) toward target coordinates.
 */
function calculateGaze(
  botCenter: { x: number; y: number },
  target: { x: number; y: number }
): { lookX: number; lookY: number } {
  return {
    lookX: Math.tanh((target.x - botCenter.x) / 260),
    lookY: -Math.tanh((target.y - botCenter.y) / 200),
  };
}

export type { AvatarHandle, AvatarProps } from "./types";
export type { AvatarHandle as OloHandle, AvatarProps as OloProps } from "./types";

export const Avatar = forwardRef<AvatarHandle, AvatarProps>(
  (
    {
      state = "idle",
      emote = null,
      eye = null,
      outfit = "none",
      size = 180,
      bleed = 0.3,
      followCursor = true,
      look = null,
      bodyColor = null,
      dancing = false,
      asymmetricEyes = true,
      showNose = true,
      showSmile = true,
      interactive = true,
      sound = null,
      onClick,
      onDoubleClick,
      onDizzy,
      className,
      style,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<BotEngine | null>(null);

    // Track mouse position
    const pointerRef = useRef<{ x: number; y: number } | null>(null);

    // Initialize Olo engine once
    if (!engineRef.current) {
      const eng = new BotEngine();
      eng.particleOverhang = 0;
      engineRef.current = eng;
    }

    const engine = engineRef.current;

    // Synchronize callbacks & sound
    useEffect(() => {
      engine.sound = sound;
    }, [engine, sound]);

    useEffect(() => {
      engine.onDizzy = onDizzy ?? null;
    }, [engine, onDizzy]);

    // Synchronize state
    useEffect(() => {
      engine.setState(state);
    }, [engine, state]);

    // Synchronize outfit
    useEffect(() => {
      const resolved = resolveOutfit(outfit);
      engine.setOutfit(resolved);
    }, [engine, outfit]);

    // Synchronize body color tint
    useEffect(() => {
      if (!bodyColor) {
        engine.bodyColor = null;
      } else if (typeof bodyColor === "string") {
        engine.bodyColor = hexToRGB(bodyColor);
      } else {
        engine.bodyColor = bodyColor as RGB;
      }
    }, [engine, bodyColor]);

    // Synchronize emote
    useEffect(() => {
      if (emote) {
        engine.triggerEmote(emote);
      }
    }, [engine, emote]);

    // Synchronize eye override
    useEffect(() => {
      if (eye) {
        engine.permanentEye = eye;
        engine.eyeOverride = eye;
        engine.eyeOverrideUntil = Number.POSITIVE_INFINITY;
      } else {
        engine.permanentEye = null;
        engine.eyeOverride = null;
        engine.eyeOverrideUntil = 0;
      }
    }, [engine, eye]);

    // Synchronize dancing mode
    useEffect(() => {
      engine.setDancing(dancing);
    }, [engine, dancing]);

    // Synchronize O-l-o face features
    useEffect(() => {
      engine.asymmetricEyes = asymmetricEyes;
      engine.showNose = showNose;
      engine.showSmile = showSmile;
    }, [engine, asymmetricEyes, showNose, showSmile]);

    // Mouse tracking for gaze
    useEffect(() => {
      if (!followCursor) {
        pointerRef.current = null;
        return;
      }

      const handlePointer = (e: MouseEvent | TouchEvent) => {
        const touch = "touches" in e ? e.touches[0] : undefined;
        if (touch) {
          pointerRef.current = { x: touch.clientX, y: touch.clientY };
        } else if ("clientX" in e) {
          pointerRef.current = { x: e.clientX, y: e.clientY };
        }
      };

      const handlePointerLeave = () => {
        pointerRef.current = null;
      };

      window.addEventListener("pointermove", handlePointer as any, { passive: true });
      window.addEventListener("touchmove", handlePointer as any, { passive: true });
      window.addEventListener("touchstart", handlePointer as any, { passive: true });
      window.addEventListener("pointerleave", handlePointerLeave);
      window.addEventListener("touchend", handlePointerLeave);

      return () => {
        window.removeEventListener("pointermove", handlePointer as any);
        window.removeEventListener("touchmove", handlePointer as any);
        window.removeEventListener("touchstart", handlePointer as any);
        window.removeEventListener("pointerleave", handlePointerLeave);
        window.removeEventListener("touchend", handlePointerLeave);
      };
    }, [followCursor]);

    // Expose imperative API
    useImperativeHandle(
      ref,
      () => ({
        triggerEmote: (e: BotEmoteName, durationMs?: number) => {
          engine.triggerEmote(e, durationMs);
        },
        slap: () => {
          engine.slap();
        },
        greet: () => {
          engine.greet();
        },
        roll: (durationMs = 600, turns = 1) => {
          engine.doRoll(durationMs, turns);
        },
        emitParticles: (
          type: "heart" | "star" | "spark" | "sweat" | "z",
          count = 4
        ) => {
          engine.emit(type, count);
        },
        getEngine: () => engine,
      }),
      [engine]
    );

    // Main render loop
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      let rafId: number;
      let lastTime = performance.now();

      const loop = (currentTime: number) => {
        const dt = Math.min(0.05, Math.max(0, (currentTime - lastTime) / 1000));
        lastTime = currentTime;

        // Update gaze
        if (look) {
          engine.lookX = look.x;
          engine.lookY = look.y;
        } else if (followCursor && pointerRef.current) {
          const rect = canvas.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const g = calculateGaze({ x: centerX, y: centerY }, pointerRef.current);
          engine.lookX = g.lookX;
          engine.lookY = g.lookY;
        } else {
          // Slowly relax look back to center if no target
          engine.lookX = 0;
          engine.lookY = 0;
        }

        // Update physics & tweens
        engine.update(dt);

        // Render to canvas with Retina DPR scaling. The canvas is `pad` larger on every
        // side; the engine still draws into a size×size box offset by `pad`.
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const pad = Math.round(size * bleed);
          const full = size + pad * 2;
          const px = Math.round(full * dpr);

          if (canvas.width !== px || canvas.height !== px) {
            canvas.width = px;
            canvas.height = px;
          }

          ctx.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
          ctx.clearRect(-pad, -pad, full, full);

          ctx.save();
          engine.applyDance(ctx, size, size);
          engine.draw(ctx, size, size);
          ctx.restore();
        }

        rafId = requestAnimationFrame(loop);
      };

      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
      };
    }, [size, bleed, look, followCursor, engine]);

    // Handle interactive clicks
    const handleClick = useCallback(
      (e: React.MouseEvent<HTMLElement>) => {
        if (interactive) {
          engine.slap();
        }
        onClick?.(e);
      },
      [interactive, engine, onClick]
    );

    const handleDoubleClick = useCallback(
      (e: React.MouseEvent<HTMLElement>) => {
        if (interactive) {
          engine.greet();
        }
        onDoubleClick?.(e);
      },
      [interactive, engine, onDoubleClick]
    );

    const pad = Math.round(size * bleed);

    // The span is the layout and click box; the canvas overflows it by `pad` and lets
    // clicks through, so the bleed never covers neighbouring controls.
    return (
      <span
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        className={className ? `olo-avatar ${className}` : "olo-avatar"}
        style={{
          position: "relative",
          width: `${size}px`,
          height: `${size}px`,
          display: "inline-block",
          touchAction: "none",
          cursor: interactive ? "pointer" : "default",
          ...style,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            left: `${-pad}px`,
            top: `${-pad}px`,
            width: `${size + pad * 2}px`,
            height: `${size + pad * 2}px`,
            pointerEvents: "none",
          }}
        />
      </span>
    );
  }
);

Avatar.displayName = "OloAvatar";

export const Olo = Avatar;
export const OloAvatar = Avatar;

export default Avatar;
