import { Aura } from '../components/Aura.tsx';
import { Button } from '../components/Button.tsx';
import { Composer, TopBar } from '../components/Controls.tsx';
import { HomeworkPhoto, OloLine } from '../components/Lesson.tsx';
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
  /** Object URL of the last homework photo, shown as a thumbnail in the top bar. */
  photo?: string;
  /** Called with the photo the child took or picked. */
  onPhoto?: (photo: File) => void;
  onBye: () => void;
  leaving?: boolean;
  /**
   * After a reload the browser blocks audio until a tap, so the lesson waits for one before
   * Olo says welcome back.
   */
  awaitingContinue?: boolean;
  onContinue?: () => void;
}

/** A voice lesson: Olo on a focus aura, the turn, Olo's last line, the photo button and the mic. */
export function SessionScreen({
  turn,
  calling = false,
  line,
  micOn = true,
  onMic,
  photo,
  onPhoto,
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
          <TopBar
            left={photo && <HomeworkPhoto src={photo} compact />}
            onBye={onBye}
            byeDisabled={leaving}
          />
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
            <Composer
              listening={listening}
              micOn={micOn}
              onMic={onMic}
              photoLabel={photo ? 'New photo' : 'Show homework'}
              onPhoto={onPhoto}
            />
          )}
        </div>
      </Aura>
    </main>
  );
}
