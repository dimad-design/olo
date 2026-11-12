import { useState, type CSSProperties, type ReactNode } from 'react';
import { Aura } from '../components/Aura.tsx';
import { Button } from '../components/Button.tsx';
import { LanguageSwitch, TopBar } from '../components/Controls.tsx';
import { OloLine } from '../components/Lesson.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { cx } from '../components/cx.ts';
import { useCopy } from '../i18n.tsx';

export interface StartScreenProps {
  /** Starts a voice session with Olo. */
  onTalk: () => void;
  /**
   * Opens the camera for the homework photo. When set, it becomes the one primary action
   * and talking moves to the secondary button.
   */
  onShowHomework?: () => void;
  /** A session is being set up. */
  connecting?: boolean;
  /** Olo could not be reached; shown as a gentle line, never as a raw error. */
  failed?: boolean;
  /** Shown right above the main button, e.g. a row of game cards. */
  extras?: ReactNode;
  /**
   * Set while the LoadingScreen plays over this screen: `hidden` keeps the content and Olo
   * invisible, `revealing` fades the content in around the landing intro Olo.
   * Olo doesn't wave again when the screen mounts under an intro, he already did.
   */
  intro?: 'hidden' | 'revealing';
}

/** Order in which a block rises in after the intro. */
const order = (i: number) => ({ '--i': i }) as CSSProperties;

/** First screen: Olo waves on a warm aura, with one main action. */
export function StartScreen({
  onTalk,
  onShowHomework,
  connecting = false,
  failed = false,
  extras,
  intro,
}: StartScreenProps) {
  const [greet] = useState(intro === undefined);
  const copy = useCopy();
  return (
    <main className={cx('olo-screen', intro && `olo-start-intro-${intro}`)}>
      <Aura tone="warm">
        <div className="olo-screen-inner">
          <div className="olo-start-reveal" style={order(0)}>
            <TopBar left={<span className="olo-wordmark">olo</span>} right={<LanguageSwitch />} />
          </div>
          <div className="olo-grow olo-center olo-start-hero">
            <Mascot mood={connecting ? 'thinking' : 'idle'} size={200} greetOnMount={greet} />
            <h1 className="olo-start-reveal" style={order(1)}>{copy.greeting}</h1>
            <p className="olo-lead olo-start-lead olo-start-reveal" style={order(2)}>{copy.lead}</p>
          </div>
          <div className="olo-actions olo-start-reveal" style={order(3)}>
            {failed && <OloLine tone="hint">{copy.callFailed}</OloLine>}
            {extras}
            {onShowHomework ? (
              <>
                <Button icon="camera" block onClick={onShowHomework} disabled={connecting}>
                  {copy.showHomework}
                </Button>
                <Button variant="glass" size="md" icon="mic" block onClick={onTalk} disabled={connecting}>
                  {connecting ? copy.calling : copy.justTalk}
                </Button>
              </>
            ) : (
              <Button icon="mic" block onClick={onTalk} disabled={connecting}>
                {connecting ? copy.calling : copy.talk}
              </Button>
            )}
          </div>
        </div>
      </Aura>
    </main>
  );
}
