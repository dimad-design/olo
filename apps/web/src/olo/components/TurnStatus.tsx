import { useCopy } from '../i18n.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';

export type Turn = 'listening' | 'thinking' | 'speaking' | 'looking' | 'reconnecting';

const ICON: Record<Turn, IconName> = {
  listening: 'mic',
  thinking: 'dots',
  speaking: 'sound',
  looking: 'search',
  reconnecting: 'refresh',
};

export interface TurnStatusProps {
  turn?: Turn;
  /** Replaces the default child-friendly line. */
  text?: string;
}

/** Whose turn it is to talk, in a child's words. */
export function TurnStatus({ turn = 'listening', text }: TurnStatusProps) {
  const copy = useCopy();
  return (
    <div className={cx('olo-turn', `olo-turn-${turn}`)} role="status" aria-live="polite">
      <span className="olo-turn-icon">
        <Icon name={ICON[turn]} size={20} />
      </span>
      <span>{text ?? copy.turn[turn]}</span>
    </div>
  );
}
