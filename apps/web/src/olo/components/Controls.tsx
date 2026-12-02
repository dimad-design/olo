import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Button } from './Button.tsx';
import { LANGUAGE_CHOICES, useCopy, useLanguage } from '../i18n.tsx';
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
  /** Label of the photo button; defaults to the show-homework line. */
  photoLabel?: string;
  /** Called with the photo the child took or picked. */
  onPhoto?: (photo: File) => void;
  onMic?: () => void;
}

/** Glass bar at the bottom of a lesson: the homework photo as the main action, and the mic. */
export function Composer({
  listening = false,
  micOn = true,
  photoLabel,
  onPhoto,
  onMic,
}: ComposerProps) {
  const copy = useCopy();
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
        {photoLabel ?? copy.showHomework}
      </Button>
      <button
        type="button"
        className="olo-composer-mic"
        aria-label={micOn ? copy.micOff : copy.micOn}
        aria-pressed={!micOn}
        onClick={onMic}
      >
        <Icon name={micOn ? 'mic' : 'micOff'} />
      </button>
    </div>
  );
}

/**
 * Nearby mode, what the ask button shows and says. rest: Olo waits beside the child and the mic
 * is off. listening: Olo hears the child. thinking, speaking: Olo answers; pressing still works
 * and stops him.
 */
export type AskState = 'rest' | 'listening' | 'thinking' | 'speaking';

export interface AskBarProps {
  state: AskState;
  /** Pulses the button so the child sees where it is, while Olo explains it. */
  hint?: boolean;
  onAsk?: () => void;
  /** Called with the photo the child took or picked. */
  onPhoto?: (photo: File) => void;
}

/** Live voice bars on the button while Olo listens. */
function VoiceBars() {
  return (
    <span className="olo-ask-bars" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * Bottom of a nearby lesson: one big "Ask Olo" button, always in the same place and always meaning
 * "press and talk", and a small photo button. The button itself says what is happening, in words,
 * an icon and its colour, because that is where the child looks and where the finger is.
 */
export function AskBar({ state, hint = false, onAsk, onPhoto }: AskBarProps) {
  const copy = useCopy();
  const picker = useRef<HTMLInputElement>(null);
  const label = { rest: copy.ask, listening: copy.askListening, thinking: copy.askThinking, speaking: copy.askSpeaking }[state];
  const icon: IconName | null = { rest: 'mic' as const, listening: null, thinking: 'dots' as const, speaking: 'sound' as const }[state];

  function picked(e: ChangeEvent<HTMLInputElement>) {
    const photo = e.target.files?.[0];
    e.target.value = '';
    if (photo) onPhoto?.(photo);
  }

  // Asks on touch-down, so a child who holds the button like a voice message gets the mic at
  // once; letting go does not cut them off. A click without a pointer is the keyboard.
  const keyboardAsk = (e: MouseEvent) => {
    if (e.detail === 0) onAsk?.();
  };

  return (
    <div className={cx('olo-ask', hint && 'is-hinting')}>
      <input ref={picker} type="file" accept="image/*" hidden onChange={picked} />
      <button
        type="button"
        className={cx('olo-btn olo-btn-lg olo-ask-btn', `is-${state}`)}
        aria-label={copy.ask}
        onPointerDown={() => onAsk?.()}
        onClick={keyboardAsk}
      >
        {/* A new key per state replays the enter animation, so each change of words is seen. */}
        <span key={state} className="olo-ask-face" aria-live="polite">
          {icon ? <Icon name={icon} size={24} /> : <VoiceBars />}
          <span>{label}</span>
        </span>
      </button>
      <Button variant="glass" icon="camera" className="olo-ask-photo" onClick={() => picker.current?.click()} disabled={!onPhoto}>
        {copy.photoShort}
      </Button>
    </div>
  );
}

export interface TopBarProps {
  left?: ReactNode;
  center?: ReactNode;
  /** Shown in the right corner when there is no Bye button, e.g. the language switch. */
  right?: ReactNode;
  /** Shows a small Bye button in the corner, away from the thumb. */
  onBye?: () => void;
  byeDisabled?: boolean;
}

/** Lesson header: photo thumbnail, progress, Bye. */
export function TopBar({ left, center, right, onBye, byeDisabled }: TopBarProps) {
  const copy = useCopy();
  return (
    <div className="olo-topbar">
      <div className="olo-topbar-side">{left}</div>
      <div className="olo-topbar-center">{center}</div>
      <div className="olo-topbar-side olo-topbar-end">
        {onBye ? (
          <Button variant="glass" size="sm" icon="wave" onClick={onBye} disabled={byeDisabled}>
            {copy.bye}
          </Button>
        ) : (
          right
        )}
      </div>
    </div>
  );
}

/**
 * Language pair in the corner of the start screen: the child's language / the school's. A tap
 * opens a list of US/DE, RU/DE and DE (German only); the page text and the next lesson's Olo
 * follow the choice.
 */
export function LanguageSwitch() {
  const { language, copy, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);

  // A tap anywhere else or Escape closes the list; Escape gives focus back to the pill.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      pill.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Opening puts focus on the current language, so arrow keys and Enter work at once.
  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open]);

  const moveFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
  };

  const choose = (next: typeof language) => {
    setLanguage(next);
    setOpen(false);
    pill.current?.focus();
  };

  return (
    <div className="olo-lang-wrap" ref={root}>
      <button
        ref={pill}
        type="button"
        className="olo-btn olo-btn-glass olo-btn-sm olo-lang"
        aria-label={`${copy.chooseLanguage}: ${copy.languageName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{copy.pair}</span>
        <Icon name="chevron" size={16} className={cx('olo-lang-chev', open && 'olo-lang-chev-open')} />
      </button>
      {open && (
        <div className="olo-lang-menu" role="menu" aria-label={copy.chooseLanguage} onKeyDown={moveFocus}>
          {LANGUAGE_CHOICES.map((choice) => (
            <button
              key={choice.language}
              type="button"
              role="menuitemradio"
              aria-checked={choice.language === language}
              lang={choice.language}
              className="olo-lang-item"
              onClick={() => choose(choice.language)}
            >
              <span className="olo-lang-name">{choice.name}</span>
              <span className="olo-lang-pair">{choice.pair}</span>
              <Icon name="check" size={18} className="olo-lang-check" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
