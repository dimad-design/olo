import { useRef, useState } from 'react';
import type { OloHandle } from '../olo/avatar/index.ts';
import {
  Aura,
  Mascot,
  OloLine,
  Progress,
  TopBar,
  TurnStatus,
  type Mood,
} from '../olo/index.ts';
import { AchievementWinScreen } from './AchievementWinScreen.tsx';
import { VoiceSimBar } from './VoiceSimBar.tsx';
import { SUBJECT_GAMES, type GameScreenProps } from './types.ts';

type Wortart = 'Nomen' | 'Verb' | 'Adjektiv';

interface DetectiveCase {
  word: string;
  emoji: string;
  meaningEn: string;
  answer: Wortart;
  hintEn: string;
}

const CASES: readonly DetectiveCase[] = [
  {
    word: 'Schmetterling',
    emoji: '🦋',
    meaningEn: 'butterfly',
    answer: 'Nomen',
    hintEn: 'An animal with a capital S — try Nomen!',
  },
  {
    word: 'fliegen',
    emoji: '🎈',
    meaningEn: 'to fly',
    answer: 'Verb',
    hintEn: 'Something you can DO — try Verb!',
  },
  {
    word: 'schnell',
    emoji: '⚡',
    meaningEn: 'fast',
    answer: 'Adjektiv',
    hintEn: 'Describes HOW something is — try Adjektiv!',
  },
];

const WORTART_CARDS: readonly {
  kind: Wortart;
  badge: string;
}[] = [
  { kind: 'Nomen', badge: '🏛️' },
  { kind: 'Verb', badge: '🏃' },
  { kind: 'Adjektiv', badge: '✨' },
];

const ACHIEVEMENT = SUBJECT_GAMES[1]!;

export function WortartenDetekteiGame({ onWin, onExit, initialPhase = 'play' }: GameScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [phase, setPhase] = useState<'play' | 'win'>(initialPhase === 'win' ? 'win' : 'play');
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<Wortart | null>(
    initialPhase === 'retry' ? 'Verb' : null,
  );
  const [result, setResult] = useState<'correct' | 'retry' | null>(
    initialPhase === 'retry' ? 'retry' : null,
  );

  const current = CASES[step] ?? CASES[0]!;

  function handlePick(choice: Wortart) {
    if (result === 'correct') return;
    setPicked(choice);
    if (choice === current.answer) {
      setResult('correct');
      oloRef.current?.triggerEmote('proud', 1500);
      oloRef.current?.emitParticles('star', 6);
      setTimeout(() => {
        if (step + 1 < CASES.length) {
          setStep((s) => s + 1);
          setPicked(null);
          setResult(null);
        } else {
          setPhase('win');
          onWin(ACHIEVEMENT.gameId);
        }
      }, 900);
    } else {
      setResult('retry');
      oloRef.current?.triggerEmote('wink', 1400);
    }
  }

  if (phase === 'win') {
    return (
      <AchievementWinScreen
        achievement={ACHIEVEMENT}
        onPlayAgain={() => {
          setStep(0);
          setPicked(null);
          setResult(null);
          setPhase('play');
        }}
        onFinish={onExit}
      />
    );
  }

  const mood: Mood =
    result === 'correct' ? 'praise' : result === 'retry' ? 'hint' : 'looking';

  return (
    <main className="olo-screen">
      <Aura tone="focus">
        <div className="olo-screen-inner olo-session">
          <TopBar
            left={<span className="olo-wordmark">olo</span>}
            center={<Progress total={CASES.length} done={step} />}
            onBye={onExit}
          />

          <div className="olo-grow olo-center olo-session-stage">
            <Mascot ref={oloRef} mood={mood} size={136} outfit="roundGlasses" />
            <TurnStatus turn={result === 'retry' ? 'thinking' : 'looking'} />

            <div className="olo-stage-stretch">
              <div className="olo-word">
                <div className="olo-word-row">
                  <span className="olo-word-noun" lang="de">
                    {current.word}
                  </span>
                  <span className="olo-word-pic" aria-hidden="true">
                    {current.emoji}
                  </span>
                </div>
                <div className="olo-word-meaning">
                  means <b>{current.meaningEn}</b>
                </div>
              </div>

              <div className="olo-wortarten-grid" role="group" aria-label="Choose part of speech">
                {WORTART_CARDS.map((card) => {
                  const state = picked === card.kind ? result : null;
                  return (
                    <button
                      key={card.kind}
                      type="button"
                      aria-pressed={picked === card.kind}
                      className={`olo-wortart-btn ${state ? `is-${state}` : ''}`}
                      onClick={() => handlePick(card.kind)}
                    >
                      <span className="olo-wortart-icon" aria-hidden="true">
                        {card.badge}
                      </span>
                      <span className="olo-wortart-name" lang="de">
                        {card.kind}
                      </span>
                    </button>
                  );
                })}
              </div>

              {result === 'retry' && <OloLine tone="hint">{current.hintEn}</OloLine>}
            </div>
          </div>

          <VoiceSimBar
            voicePhraseDe={current.answer}
            onSpeak={() => handlePick(current.answer)}
          />
        </div>
      </Aura>
    </main>
  );
}
