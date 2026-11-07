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

interface KunstTask {
  nounDe: string;
  emoji: string;
  meaningEn: string;
  correctId: string;
  voicePhraseDe: string;
  socraticHint: string;
}

const COLORS = [
  { id: 'blau', labelDe: 'blau', swatch: '#1d6fd8' },
  { id: 'gelb', labelDe: 'gelb', swatch: '#f3b300' },
  { id: 'gruen', labelDe: 'grün', swatch: '#16824a' },
] as const;

const TASKS: readonly KunstTask[] = [
  {
    nounDe: 'Sonne',
    emoji: '☀️',
    meaningEn: 'sun is yellow',
    correctId: 'gelb',
    voicePhraseDe: 'gelb',
    socraticHint: 'The sun ☀️ is yellow — try gelb!',
  },
  {
    nounDe: 'Blatt',
    emoji: '🌿',
    meaningEn: 'leaf is green',
    correctId: 'gruen',
    voicePhraseDe: 'grün',
    socraticHint: 'The leaf 🌿 is green — try grün!',
  },
  {
    nounDe: 'Himmel',
    emoji: '☁️',
    meaningEn: 'sky is blue',
    correctId: 'blau',
    voicePhraseDe: 'blau',
    socraticHint: 'The sky is blue — try blau!',
  },
];

const ACHIEVEMENT = SUBJECT_GAMES[4]!;

export function ElfchenKunstGame({ onWin, onExit, initialPhase = 'play' }: GameScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [phase, setPhase] = useState<'play' | 'win'>(initialPhase === 'win' ? 'win' : 'play');
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(initialPhase === 'retry' ? 'blau' : null);
  const [result, setResult] = useState<'correct' | 'retry' | null>(
    initialPhase === 'retry' ? 'retry' : null,
  );

  const current = TASKS[step] ?? TASKS[0]!;

  function handlePick(optionId: string) {
    if (result === 'correct') return;
    setPicked(optionId);
    if (optionId === current.correctId) {
      setResult('correct');
      oloRef.current?.triggerEmote('love', 1500);
      oloRef.current?.emitParticles('heart', 6);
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
            <Mascot ref={oloRef} mood={mood} size={136} outfit="crown" />
            <TurnStatus turn={result === 'retry' ? 'thinking' : 'listening'} />

            <div className="olo-stage-stretch">
              <div className="olo-word">
                <div className="olo-word-row">
                  <span className="olo-word-noun" lang="de">
                    {current.nounDe}
                  </span>
                  <span
                    className={`olo-word-pic olo-paint-pic ${
                      result === 'correct' ? 'is-painted' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {current.emoji}
                  </span>
                </div>
                <div className="olo-word-meaning">{current.meaningEn}</div>
              </div>

              <div className="olo-kunst-options" role="group" aria-label="Pick a color">
                {COLORS.map((opt) => {
                  const isSelected = picked === opt.id;
                  const stateClass =
                    isSelected && result === 'correct'
                      ? 'is-correct'
                      : isSelected && result === 'retry'
                        ? 'is-retry'
                        : '';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handlePick(opt.id)}
                      className={`olo-kunst-choice ${stateClass}`}
                    >
                      <span
                        className="olo-color-dot"
                        style={{ background: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span className="olo-wortart-name" lang="de">
                        {opt.labelDe}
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
            onSpeak={() => handlePick(current.correctId)}
          />
        </div>
      </Aura>
    </main>
  );
}
