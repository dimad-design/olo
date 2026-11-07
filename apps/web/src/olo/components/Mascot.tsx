import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Olo, type OloHandle } from '../avatar/index.ts';
import type { BotStateName, EyeShape, OutfitSelection } from '../avatar/types.ts';
import { cx } from './cx.ts';

/** Lesson mood, not engine state: the component picks Olo's state, eyes and motion. */
export type Mood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'looking'
  | 'hint'
  | 'praise'
  | 'reconnecting';

const MOOD: Record<Mood, { state: BotStateName; eye?: EyeShape; dancing?: boolean }> = {
  idle: { state: 'idle' },
  listening: { state: 'idle', eye: 'wide' },
  thinking: { state: 'thinking' },
  speaking: { state: 'idle', dancing: true },
  looking: { state: 'searching' },
  hint: { state: 'question' },
  praise: { state: 'finished' },
  reconnecting: { state: 'sleeping' },
};

export interface MascotProps {
  mood?: Mood;
  /** 160–200 on the start screen, 120–140 during a lesson. */
  size?: number;
  /** Outfits are a reward: give one only on the finish screen. */
  outfit?: OutfitSelection;
  /** Wave once after mounting. */
  greetOnMount?: boolean;
  /** Proud emote and stars once after mounting. */
  celebrate?: boolean;
  /** The glowing disc behind Olo. */
  halo?: boolean;
  className?: string;
}

/** Olo on a glowing halo. */
export const Mascot = forwardRef<OloHandle, MascotProps>(function Mascot(
  { mood = 'idle', size = 160, outfit = 'none', greetOnMount = false, celebrate = false, halo = true, className },
  ref,
) {
  const olo = useRef<OloHandle>(null);
  // Olo's canvas ref is attached before this handle is read, so the cast is safe.
  useImperativeHandle(ref, () => olo.current as OloHandle, []);
  const m = MOOD[mood];

  useEffect(() => {
    if (!greetOnMount && !celebrate) return;
    const timer = setTimeout(() => {
      if (greetOnMount) olo.current?.greet();
      if (celebrate) {
        olo.current?.triggerEmote('proud');
        olo.current?.emitParticles('star', 6);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [greetOnMount, celebrate]);

  return (
    <div
      className={cx('olo-mascot', `olo-mascot-${mood}`, halo && 'olo-mascot-halo', className)}
      style={{ width: size, height: size }}
    >
      <Olo
        ref={olo}
        size={size}
        state={m.state}
        eye={m.eye ?? null}
        dancing={m.dancing ?? false}
        outfit={outfit}
        followCursor
        interactive={mood !== 'speaking'}
      />
    </div>
  );
});
