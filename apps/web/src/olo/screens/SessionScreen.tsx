import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Aura } from '../components/Aura.tsx';
import { Button } from '../components/Button.tsx';
import { Composer, TopBar } from '../components/Controls.tsx';
import { HomeworkPhoto, OloLine, type PhotoStatus } from '../components/Lesson.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { TurnStatus, type Turn } from '../components/TurnStatus.tsx';
import { cx } from '../components/cx.ts';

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
}: SessionScreenProps) {
  const listening = turn === 'listening' && micOn;
  const status = calling
    ? 'Calling Olo…'
    : turn === 'listening' && !micOn
      ? 'Tap the mic to talk'
      : undefined;
  const view = usePhotoPlacement(photo, photo !== undefined && photoStatus !== 'ready');

  return (
    <main className="olo-screen">
      <Aura tone="focus">
        <div className="olo-screen-inner olo-session">
          <TopBar
            left={view.photo && !view.centered && <HomeworkPhoto src={view.photo} status={photoStatus} compact />}
            onBye={onBye}
            byeDisabled={leaving}
          />
          <div className={cx('olo-grow olo-center olo-session-stage', view.centered && 'is-scanning')}>
            <Mascot mood={awaitingContinue ? 'idle' : turn} size={140} />
            {!awaitingContinue && <TurnStatus turn={turn} text={status} />}
            {view.photo && view.centered && <HomeworkPhoto src={view.photo} status={photoStatus} stage />}
            {/* No transcript of Olo's speech: the child listens instead of reading (child UI guidelines). */}
            {awaitingContinue && <OloLine>You're back! Tap the button and we'll keep going.</OloLine>}
            {!awaitingContinue && photoFailed && (
              <OloLine tone="hint">That photo didn't reach me. Let's try again!</OloLine>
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
