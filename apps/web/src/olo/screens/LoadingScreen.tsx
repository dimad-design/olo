import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Olo, type OloHandle } from '../avatar/index.ts';
import { cx } from '../components/cx.ts';

export interface LoadingScreenProps {
  /** Olo starts gliding to his place on the start screen: reveal the screen around him. */
  onLeave: () => void;
  /** Olo has landed; unmount this screen and show the start screen's own Olo. */
  onDone: () => void;
  /** Where Olo lands. Defaults to the start screen's mascot. */
  targetSelector?: string;
}

/** Olo's size during the intro; he shrinks to the start screen's size on the way out. */
const SIZE = 280;

// Timeline in ms from mount. Kept slow on purpose: this is a calm hello, not a show.
const T_BORN = 2100; // the body blooms around the drawn face
const T_ALIVE = 2900; // the drawn letters hand over to the canvas face
const T_GREET = 3100; // Olo waves
const T_LEAVE = 4400; // Olo glides to the start screen
const T_LAND = 1600; // after T_LEAVE: the start screen's content has finished rising

const REDUCED = { born: 0, alive: 0, greet: 200, leave: 1200, land: 400 };

type Phase = 'draw' | 'born' | 'alive' | 'leaving';

/**
 * Splash before the start screen: "O l o" is drawn on a plain surface, Olo's body blooms
 * around the letters so they become his face, he waves, then glides into the start screen
 * while its aura and content fade in around him.
 */
export function LoadingScreen({
  onLeave,
  onDone,
  targetSelector = '.olo-start-hero .olo-mascot',
}: LoadingScreenProps) {
  const [phase, setPhase] = useState<Phase>('draw');
  const [flight, setFlight] = useState<CSSProperties>();
  const olo = useRef<OloHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  // Callbacks change identity on every App render; the timeline must not restart.
  const handlers = useRef({ onLeave, onDone });
  handlers.current = { onLeave, onDone };

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = reduced
      ? REDUCED
      : { born: T_BORN, alive: T_ALIVE, greet: T_GREET, leave: T_LEAVE, land: T_LAND };
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const minDelay = new Promise((resolve) => at(t.leave, () => resolve(null)));

    at(t.born, () => setPhase('born'));
    at(t.alive, () => setPhase('alive'));
    at(t.greet, () => olo.current?.greet());

    // Wait for the web fonts too, so the start screen doesn't reflow under a landed Olo.
    Promise.all([minDelay, document.fonts?.ready]).then(() => {
      if (cancelled) return;
      setFlight(flightTo(stage.current, document.querySelector(targetSelector)));
      setPhase('leaving');
      handlers.current.onLeave();
      at(t.land, () => handlers.current.onDone());
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [targetSelector]);

  return (
    <div className={cx('olo-intro', `is-${phase}`)} aria-hidden="true">
      <div className="olo-intro-stage" ref={stage} style={{ width: SIZE, height: SIZE, ...flight }}>
        <div className="olo-intro-body olo-mascot olo-mascot-halo" style={{ width: SIZE, height: SIZE }}>
          <Olo ref={olo} size={SIZE} state="idle" followCursor={false} interactive={false} />
        </div>
        <FaceLetters size={SIZE} />
      </div>
    </div>
  );
}

/** Moves and scales the stage onto the target's box. */
function flightTo(stage: HTMLElement | null, target: Element | null): CSSProperties | undefined {
  if (!stage || !target) return undefined;
  const from = stage.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  return { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})` };
}

/**
 * The O-l-o face as SVG strokes, placed exactly where the avatar engine draws it at rest
 * (see drawEyes in avatar/engine.ts: R = 0.31 * size, eye pitch 0.14, eye spread 0.44,
 * big left "O", small right "o", "l" nose, smile below), so the drawn letters and the
 * canvas face line up when one hands over to the other.
 */
function FaceLetters({ size }: { size: number }) {
  const R = size * 0.31;
  const cx = size / 2;
  const cy = size / 2 + R * 0.02;
  const stroke = R * 0.08;

  const eye = (side: -1 | 1) => {
    const big = side < 0;
    const x = cx + side * 0.4216 * R;
    const y = cy - 0.1395 * R + (big ? -0.012 : 0.026) * R;
    const scale = big ? 1.18 : 0.8;
    const rx = 0.24 * scale * 0.46 * 0.9048 * R;
    const ry = 0.26 * scale * 0.46 * 0.99 * R;
    // Starts at the top and runs counter-clockwise, the way a hand writes an O.
    return `M ${x} ${y - ry} A ${rx} ${ry} 0 1 0 ${x} ${y + ry} A ${rx} ${ry} 0 1 0 ${x} ${y - ry}`;
  };

  const noseY = cy - 0.1395 * R;
  const nose = `M ${cx} ${noseY - 0.1386 * R} L ${cx} ${noseY + 0.1485 * R}`;

  // Arc from 0.86π to 0.14π around a centre just below the eyes, drawn left to right.
  const smileCy = cy + 0.1987 * R - 0.08 * 0.98 * R;
  const r = 0.25 * R;
  const a0 = Math.PI * 0.86;
  const a1 = Math.PI * 0.14;
  const smile = `M ${cx + r * Math.cos(a0)} ${smileCy + r * Math.sin(a0) * 0.98} A ${r} ${r * 0.98} 0 0 0 ${
    cx + r * Math.cos(a1)
  } ${smileCy + r * Math.sin(a1) * 0.98}`;

  return (
    <svg className="olo-intro-face" viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <g fill="none" strokeWidth={stroke} strokeLinecap="round">
        <path className="olo-intro-stroke olo-intro-o" d={eye(-1)} pathLength={1} />
        <path className="olo-intro-stroke olo-intro-l" d={nose} pathLength={1} />
        <path className="olo-intro-stroke olo-intro-o2" d={eye(1)} pathLength={1} />
        <path className="olo-intro-stroke olo-intro-smile" d={smile} pathLength={1} />
      </g>
    </svg>
  );
}
