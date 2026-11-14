import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { VoiceBeam } from 'voice-glow';
import { Aura } from '../components/Aura.tsx';
import { Button } from '../components/Button.tsx';
import { AskBar, Composer, TopBar, type AskState } from '../components/Controls.tsx';
import { HomeworkPhoto, OloLine, type PhotoStatus } from '../components/Lesson.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { TurnStatus, type Turn } from '../components/TurnStatus.tsx';
import { cx } from '../components/cx.ts';
import { useCopy } from '../i18n.tsx';

export interface SessionScreenProps {
  /** Whose turn it is; drives Olo's mood and the status pill. */
  turn: Turn;
  /** Olo has not joined yet: the first call, as opposed to a dropped connection. */
  calling?: boolean;
  /** The child's microphone is on. */
  micOn?: boolean;
  onMic?: () => void;
  /**
   * Object URL of the last homework photo: large under Olo while he scans it, then a thumbnail
   * in the top bar.
   */
  photo?: string;
  photoStatus?: PhotoStatus;
  /** The last photo did not reach Olo; asks the child to try again. */
  photoFailed?: boolean;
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
  /**
   * Nearby mode (design doc 6.10): the "Ask Olo" button replaces the photo button and the mic,
   * and while Olo waits beside the child he is small and calm.
   */
  nearby?: {
    state: AskState;
    /** The child's microphone, for the glow that rises from the bottom edge while Olo listens. */
    stream?: MediaStream | null;
    /** Olo is explaining the button: it pulses. */
    hint: boolean;
    onAsk: () => void;
  };
}

/** A voice lesson: Olo on a focus aura, whose turn it is, the photo button and the mic. */
export function SessionScreen({
  turn,
  calling = false,
  micOn = true,
  onMic,
  photo,
  photoStatus = 'ready',
  photoFailed = false,
  onPhoto,
  onBye,
  leaving = false,
  awaitingContinue = false,
  onContinue,
  nearby,
}: SessionScreenProps) {
  const copy = useCopy();
  const listening = turn === 'listening' && micOn;
  // In the nearby mode the mic is off on purpose while Olo rests, so there is no "tap the mic".
  const status = calling ? copy.calling : !nearby && turn === 'listening' && !micOn ? copy.tapMic : undefined;
  const resting = nearby?.state === 'rest' && turn === 'listening' && !calling && !awaitingContinue;
  const view = usePhotoPlacement(photo, photo !== undefined && photoStatus !== 'ready');
  // In the nearby mode the button says whether Olo listens, thinks or speaks; the pill near Olo
  // stays only for the photo scan and a lost connection.
  const showTurn = !awaitingContinue && (!nearby || calling || turn === 'looking' || turn === 'reconnecting');

  const content = (
        <div className="olo-screen-inner olo-session">
          <TopBar
            left={view.photo && !view.centered && <HomeworkPhoto src={view.photo} status={photoStatus} compact />}
            onBye={onBye}
            byeDisabled={leaving}
          />
          <div className={cx('olo-grow olo-center olo-session-stage', view.centered && 'is-scanning')}>
            <Mascot
              mood={awaitingContinue || resting ? 'idle' : turn}
              size={140}
              className={resting ? 'olo-mascot-nearby' : undefined}
            />
            {resting ? (
              <p className="olo-nearby-line" role="status" aria-live="polite">
                {copy.nearbyRest}
              </p>
            ) : (
              showTurn && <TurnStatus turn={turn} text={status} />
            )}
            {view.photo && view.centered && <HomeworkPhoto src={view.photo} status={photoStatus} stage />}
            {/* No transcript of Olo's speech: the child listens instead of reading (child UI guidelines). */}
            {awaitingContinue && <OloLine>{copy.welcomeBack}</OloLine>}
            {!awaitingContinue && photoFailed && (
              <OloLine tone="hint">{copy.photoFailed}</OloLine>
            )}
          </div>
          {awaitingContinue ? (
            <div className="olo-actions">
              <Button icon="arrow" block onClick={onContinue} disabled={!onContinue}>
                {onContinue ? copy.keepGoing : copy.calling}
              </Button>
            </div>
          ) : nearby ? (
            <AskBar state={nearby.state} hint={nearby.hint} onAsk={nearby.onAsk} onPhoto={onPhoto} />
          ) : (
            <Composer
              listening={listening}
              micOn={micOn}
              onMic={onMic}
              photoLabel={photo ? copy.newPhoto : copy.showHomework}
              onPhoto={onPhoto}
            />
          )}
        </div>
  );

  return (
    <main className="olo-screen">
      <Aura tone="focus">
        {nearby ? (
          // A colourful glow rises from the bottom edge while Olo listens and grows with the
          // child's voice; it fades out as soon as he stops listening.
          <VoiceBeam
            className="olo-voice"
            type="mobile"
            theme="light"
            active={nearby.state === 'listening'}
            stream={nearby.stream ?? null}
            colors={VOICE_COLORS}
            // On the light screen the default resting glow is barely there; while Olo listens it
            // should show even before the first word.
            idle={VOICE_IDLE}
          >
            {content}
          </VoiceBeam>
        ) : (
          content
        )}
      </Aura>
    </main>
  );
}

// Olo's palette for the glow: the centre lobe, then pairs outward.
const VOICE_IDLE = 0.55;
const VOICE_COLORS = ['#5b5bf0', '#ff8fb8', '#7ec4ff', '#ffb27a', '#b9a8ff', '#ffd36b', '#8fd8ff'];

interface PhotoPlacement {
  photo?: string;
  /** In the middle under Olo while he scans it; otherwise a thumbnail in the top bar. */
  centered: boolean;
}

/**
 * Where the homework photo is drawn. A change of photo or place is applied inside a view
 * transition, so Olo glides up when a photo arrives and the photo flies to the corner only
 * after the scan. Without view transitions, or with reduced motion, it just switches.
 */
function usePhotoPlacement(photo: string | undefined, centered: boolean): PhotoPlacement {
  const [view, setView] = useState<PhotoPlacement>({ photo, centered });
  useLayoutEffect(() => {
    if (view.photo === photo && view.centered === centered) return;
    const next = { photo, centered };
    const animate =
      typeof document.startViewTransition === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate) {
      setView(next);
      return;
    }
    document.startViewTransition(() => flushSync(() => setView(next)));
  }, [photo, centered, view]);
  return view;
}
