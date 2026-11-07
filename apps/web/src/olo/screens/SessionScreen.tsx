import { Aura } from '../components/Aura.tsx';
import { Button } from '../components/Button.tsx';
import { Composer, TopBar } from '../components/Controls.tsx';
import { OloLine } from '../components/Lesson.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { TurnStatus, type Turn } from '../components/TurnStatus.tsx';

export interface SessionScreenProps {
  /** Whose turn it is; drives Olo's mood and the status pill. */
  turn: Turn;
  /** Olo has not joined yet: the first call, as opposed to a dropped connection. */
  calling?: boolean;
  /** The last thing Olo said. Only this line is shown, never a history. */
  line?: string;
  /** The child's microphone is on. */
  micOn?: boolean;
  onMic?: () => void;
  /** Typed fallback for when speech is not recognised. */
  onSend?: (text: string) => void;
  onBye: () => void;
  leaving?: boolean;
  /**
   * After a reload the browser blocks audio until a tap, so the lesson waits for one before
   * Olo says welcome back.
   */
  awaitingContinue?: boolean;
  onContinue?: () => void;
}

/** A voice lesson: Olo on a focus aura, the turn, Olo's last line and the composer. */
export function SessionScreen({
  turn,
  calling = false,
  line,
  micOn = true,
  onMic,
  onSend,
  onBye,
  leaving = false,
  awaitingContinue = false,
  onContinue,
}: SessionScreenProps) {
  const listening = turn === 'listening' && micOn;
  const status = calling
    ? 'Calling Olo…'
    : turn === 'listening' && !micOn
      ? 'Tap the mic to talk'
      : undefined;

  return (
    <main className="olo-screen">
      <Aura tone="focus">
        <div className="olo-screen-inner olo-session">
          <TopBar onBye={onBye} byeDisabled={leaving} />
          <div className="olo-grow olo-center olo-session-stage">
            <Mascot mood={awaitingContinue ? 'idle' : turn} size={140} />
            {!awaitingContinue && <TurnStatus turn={turn} text={status} />}
            {awaitingContinue ? (
              <OloLine>You're back! Tap the button and we'll keep going.</OloLine>
            ) : (
              line && <OloLine>{line}</OloLine>
            )}
          </div>
          {awaitingContinue ? (
            <div className="olo-actions">
              <Button icon="arrow" block onClick={onContinue} disabled={!onContinue}>
                {onContinue ? 'Keep going' : 'Calling Olo…'}
              </Button>
            </div>
          ) : (
            <Composer listening={listening} micOn={micOn} onMic={onMic} onSend={onSend} />
          )}
        </div>
      </Aura>
    </main>
  );
}
