import { useState, type ButtonHTMLAttributes, type FormEvent, type ReactNode } from 'react';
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
  placeholder?: string;
  /** Shows the camera button. */
  onPhoto?: () => void;
  onMic?: () => void;
  /** Typed fallback for when speech is not recognised. */
  onSend?: (text: string) => void;
}

/** Glass bar at the bottom of a lesson: camera, typed fallback, mic. */
export function Composer({
  listening = false,
  micOn = true,
  placeholder = 'Type instead',
  onPhoto,
  onMic,
  onSend,
}: ComposerProps) {
  const [text, setText] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    onSend?.(value);
    setText('');
  }

  return (
    <form className={cx('olo-composer', listening && 'is-listening', !micOn && 'is-muted')} onSubmit={submit}>
      {onPhoto && (
        <button type="button" className="olo-composer-side" aria-label="Show homework" onClick={onPhoto}>
          <Icon name="camera" />
        </button>
      )}
      <label className="olo-composer-field">
        <Icon name="keyboard" size={20} />
        <input
          id="olo-composer-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label="Type to Olo"
          enterKeyHint="send"
        />
      </label>
      <button
        type="button"
        className="olo-composer-mic"
        aria-label={micOn ? 'Turn the mic off' : 'Turn the mic on'}
        aria-pressed={micOn}
        onClick={onMic}
      >
        <Icon name="mic" />
      </button>
    </form>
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
