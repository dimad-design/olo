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

interface MathTask {
  leftVisual: string;
  rightVisual?: string;
  answerNum: number;
  voicePhraseDe: string;
  options: readonly { num: number; wordDe: string }[];
  socraticHint: string;
}

const TASKS: readonly MathTask[] = [
  {
    leftVisual: '🚂 3 →',
    rightVisual: '→ 5',
    answerNum: 4,
    voicePhraseDe: 'vier',
    options: [
      { num: 2, wordDe: 'zwei' },
      { num: 4, wordDe: 'vier' },
      { num: 6, wordDe: 'sechs' },
    ],
    socraticHint: 'eins, zwei, drei ... try vier (4)!',
  },
  {
    leftVisual: '🧱 4 + 3 =',
    answerNum: 7,
    voicePhraseDe: 'sieben',
    options: [
      { num: 6, wordDe: 'sechs' },
      { num: 7, wordDe: 'sieben' },
      { num: 8, wordDe: 'acht' },
    ],
    socraticHint: '4 + 3 = 7 — try sieben!',
  },
  {
    leftVisual: '🍎 2€ + 🥨 3€ =',
    answerNum: 5,
    voicePhraseDe: 'fünf Euro',
    options: [
      { num: 4, wordDe: 'vier €' },
      { num: 5, wordDe: 'fünf €' },
      { num: 6, wordDe: 'sechs €' },
    ],
    socraticHint: '2 + 3 = 5 — try fünf €!',
  },
];

const ACHIEVEMENT = SUBJECT_GAMES[2]!;

export function ZahlenZugKioskGame({ onWin, onExit, initialPhase = 'play' }: GameScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [phase, setPhase] = useState<'play' | 'win'>(initialPhase === 'win' ? 'win' : 'play');
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(initialPhase === 'retry' ? 2 : null);
  const [result, setResult] = useState<'correct' | 'retry' | null>(
    initialPhase === 'retry' ? 'retry' : null,
  );

  const current = TASKS[step] ?? TASKS[0]!;

  function handlePick(num: number) {
    if (result === 'correct') return;
    setPicked(num);
    if (num === current.answerNum) {
      setResult('correct');
      oloRef.current?.triggerEmote('happy', 1500);
      oloRef.current?.emitParticles('star', 6);
      setTimeout(() => {
        if (step + 1 < TASKS.length) {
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
    result === 'correct' ? 'praise' : result === 'retry' ? 'hint' : 'listening';

  return (
    <main className="olo-screen">
      <Aura tone="focus">
        <div className="olo-screen-inner olo-session">
          <TopBar
            left={<span className="olo-wordmark">olo</span>}
            center={<Progress total={TASKS.length} done={step} />}
            onBye={onExit}
          />

          <div className="olo-grow olo-center olo-session-stage">
            <Mascot ref={oloRef} mood={mood} size={136} outfit="sunglasses" />
            <TurnStatus turn={result === 'retry' ? 'thinking' : 'listening'} />

            <div className="olo-stage-stretch">
              <div className="olo-word olo-math-card">
                <div className="olo-word-row olo-math-row">
                  <span className="olo-math-eq">{current.leftVisual}</span>
                  <span className={`olo-word-slot ${result === 'correct' ? 'olo-slot-das' : ''}`}>
                    {result === 'correct' ? current.answerNum : '?'}
                  </span>
                  {current.rightVisual && (
                    <span className="olo-math-eq">{current.rightVisual}</span>
                  )}
                </div>
              </div>

              <div className="olo-math-options" role="group" aria-label="Number choices">
                {current.options.map((opt) => {
                  const isSelected = picked === opt.num;
                  const stateClass =
                    isSelected && result === 'correct'
                      ? 'is-correct'
                      : isSelected && result === 'retry'
                        ? 'is-retry'
                        : '';
                  return (
                    <button
                      key={opt.num}
                      type="button"
                      onClick={() => handlePick(opt.num)}
                      className={`olo-math-choice ${stateClass}`}
                    >
                      <span className="olo-math-choice-num">{opt.num}</span>
                      <span className="olo-math-choice-word" lang="de">
                        {opt.wordDe}
                      </span>
                    </button>
                  );
                })}
              </div>

              {result === 'retry' && <OloLine tone="hint">{current.socraticHint}</OloLine>}
            </div>
          </div>

          <VoiceSimBar
            voicePhraseDe={current.voicePhraseDe}
            onSpeak={() => handlePick(current.answerNum)}
          />
        </div>
      </Aura>
    </main>
  );
}
