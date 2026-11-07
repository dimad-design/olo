import { useRef, type ButtonHTMLAttributes, type ChangeEvent, type ReactNode } from 'react';
import { Button } from './Button.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';

export interface ReplyChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  children: ReactNode;
}

/** A short thing the child can say or tap, in the child's own words. */
export function ReplyChip({ icon, children, className, type = 'button', ...rest }: ReplyChipProps) {
  return (
    <button type={type} {...rest} className={cx('olo-chip', className)}>
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
      <Icon name="chevron" size={16} className="olo-chip-chev" />
    </button>
  );
}

export interface ComposerProps {
  /** The mic is open and Olo is listening. */
  listening?: boolean;
  /** The child's microphone is on; off shows the mic button as muted. */
  micOn?: boolean;
  /** Label of the photo button. */
  photoLabel?: string;
  /** Called with the photo the child took or picked. */
  onPhoto?: (photo: File) => void;
  onMic?: () => void;
}

/** Glass bar at the bottom of a lesson: the homework photo as the main action, and the mic. */
export function Composer({
  listening = false,
  micOn = true,
  photoLabel = 'Show homework',
  onPhoto,
  onMic,
}: ComposerProps) {
  const picker = useRef<HTMLInputElement>(null);

  function picked(e: ChangeEvent<HTMLInputElement>) {
    const photo = e.target.files?.[0];
    // Reset so picking the same photo again still fires a change.
    e.target.value = '';
    if (photo) onPhoto?.(photo);
  }

  return (
    <div className={cx('olo-composer', listening && 'is-listening', !micOn && 'is-muted')}>
      {/* No `capture`: phones then offer both the camera and the photo library. */}
      <input ref={picker} type="file" accept="image/*" hidden onChange={picked} />
      <Button icon="camera" className="olo-composer-photo" onClick={() => picker.current?.click()} disabled={!onPhoto}>
        {photoLabel}
      </Button>
      <button
        type="button"
        className="olo-composer-mic"
        aria-label={micOn ? 'Turn the mic off' : 'Turn the mic on'}
        aria-pressed={!micOn}
        onClick={onMic}
      >
        <Icon name={micOn ? 'mic' : 'micOff'} />
      </button>
    </div>
  );
}

export interface TopBarProps {
  left?: ReactNode;
  center?: ReactNode;
  /** Shows a small Bye button in the corner, away from the thumb. */
  onBye?: () => void;
  byeDisabled?: boolean;
}

/** Lesson header: photo thumbnail, progress, Bye. */
export function TopBar({ left, center, onBye, byeDisabled }: TopBarProps) {
  return (
    <div className="olo-topbar">
      <div className="olo-topbar-side">{left}</div>
      <div className="olo-topbar-center">{center}</div>
      <div className="olo-topbar-side olo-topbar-end">
        {onBye && (
          <Button variant="glass" size="sm" icon="wave" onClick={onBye} disabled={byeDisabled}>
            Bye
          </Button>
        )}
      </div>
    </div>
  );
}
