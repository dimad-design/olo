import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';

export type Turn = 'listening' | 'thinking' | 'speaking' | 'looking' | 'reconnecting';

const TURN: Record<Turn, { icon: IconName; text: string }> = {
  listening: { icon: 'mic', text: "I'm listening" },
  thinking: { icon: 'dots', text: 'Olo is thinking…' },
  speaking: { icon: 'sound', text: 'Listen to Olo' },
  looking: { icon: 'search', text: 'Looking at your homework…' },
  reconnecting: { icon: 'refresh', text: 'Fixing the radio, wait a bit…' },
};

export interface TurnStatusProps {
  turn?: Turn;
  /** Replaces the default child-friendly line. */
  text?: string;
}

/** Whose turn it is to talk, in a child's words. */
export function TurnStatus({ turn = 'listening', text }: TurnStatusProps) {
  const t = TURN[turn];
  return (
    <div className={cx('olo-turn', `olo-turn-${turn}`)} role="status" aria-live="polite">
      <span className="olo-turn-icon">
        <Icon name={t.icon} size={20} />
      </span>
      <span>{text ?? t.text}</span>
    </div>
  );
}
