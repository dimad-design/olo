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

interface MapStation {
  num: number;
  nameDe: string;
  emoji: string;
}

const STATIONS: readonly MapStation[] = [
  { num: 5, nameDe: 'Garderobe', emoji: '🧥' },
  { num: 3, nameDe: 'Sitzkreis', emoji: '🪑' },
  { num: 16, nameDe: 'Schulhof', emoji: '🏫' },
];

interface TrailStep {
  targetNum: number;
  clueDe: string;
  clueEmoji: string;
  meaningEn: string;
  voicePhraseDe: string;
  socraticHint: string;
}

const TRAIL_STEPS: readonly TrailStep[] = [
  {
    targetNum: 5,
    clueDe: 'Jacke aufhängen',
    clueEmoji: '🌧️',
    meaningEn: 'hang up your jacket',
    voicePhraseDe: 'Garderobe',
    socraticHint: 'Look for the coat 🧥 — try Garderobe!',
  },
  {
    targetNum: 3,
    clueDe: 'Morgenkreis',
    clueEmoji: '🔔',
    meaningEn: 'sit in a circle',
    voicePhraseDe: 'Sitzkreis',
    socraticHint: 'Look for the chair 🪑 — try Sitzkreis!',
  },
  {
    targetNum: 16,
    clueDe: 'Große Pause',
    clueEmoji: '☀️',
    meaningEn: 'play outside',
    voicePhraseDe: 'Schulhof',
    socraticHint: 'Look for the schoolyard 🏫 — try Schulhof!',
  },
];

const ACHIEVEMENT = SUBJECT_GAMES[3]!;

export function LesespurSchuleGame({ onWin, onExit, initialPhase = 'play' }: GameScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [phase, setPhase] = useState<'play' | 'win'>(initialPhase === 'win' ? 'win' : 'play');
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(initialPhase === 'retry' ? 3 : null);
  const [result, setResult] = useState<'correct' | 'retry' | null>(
    initialPhase === 'retry' ? 'retry' : null,
  );

  const current = TRAIL_STEPS[step] ?? TRAIL_STEPS[0]!;

  function handlePickStation(num: number) {
    if (result === 'correct') return;
    setPicked(num);
    if (num === current.targetNum) {
      setResult('correct');
      oloRef.current?.triggerEmote('proud', 1500);
      oloRef.current?.emitParticles('star', 6);
      setTimeout(() => {
        if (step + 1 < TRAIL_STEPS.length) {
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
            center={<Progress total={TRAIL_STEPS.length} done={step} />}
            onBye={onExit}
          />

          <div className="olo-grow olo-center olo-session-stage">
            <Mascot ref={oloRef} mood={mood} size={136} outfit="scarf" />
            <TurnStatus turn={result === 'retry' ? 'thinking' : 'listening'} />

            <div className="olo-stage-stretch">
              <div className="olo-word">
                <div className="olo-word-row">
                  <span className="olo-word-noun" lang="de">
                    {current.clueDe}
                  </span>
                  <span className="olo-word-pic" aria-hidden="true">
                    {current.clueEmoji}
                  </span>
                </div>
                <div className="olo-word-meaning">
                  Where do we <b>{current.meaningEn}</b>?
                </div>
              </div>

              <div className="olo-wortarten-grid" role="group" aria-label="School stations">
                {STATIONS.map((station) => {
                  const isSelected = picked === station.num;
                  const stateClass =
                    isSelected && result === 'correct'
                      ? 'is-correct'
                      : isSelected && result === 'retry'
                        ? 'is-retry'
                        : '';
                  return (
                    <button
                      key={station.num}
                      type="button"
                      onClick={() => handlePickStation(station.num)}
                      className={`olo-wortart-btn ${stateClass}`}
                    >
                      <span className="olo-wortart-icon" aria-hidden="true">
                        {station.emoji}
                      </span>
                      <span className="olo-wortart-name" lang="de">
                        {station.nameDe}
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
            onSpeak={() => handlePickStation(current.targetNum)}
          />
        </div>
      </Aura>
    </main>
  );
}
