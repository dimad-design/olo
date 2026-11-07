import { useRef, useState } from 'react';
import type { OloHandle } from '../olo/avatar/index.ts';
import {
  ArticleChoice,
  Aura,
  Mascot,
  OloLine,
  Progress,
  TopBar,
  TurnStatus,
  WordCard,
  type Article,
  type Mood,
} from '../olo/index.ts';
import { AchievementWinScreen } from './AchievementWinScreen.tsx';
import { VoiceSimBar } from './VoiceSimBar.tsx';
import { SUBJECT_GAMES, type GameScreenProps } from './types.ts';

interface SchoolItemTask {
  noun: string;
  picture: string;
  meaning: string;
  article: Article;
  socraticHint: string;
}

const TASKS: readonly SchoolItemTask[] = [
  {
    noun: 'Schere',
    picture: '✂️',
    meaning: 'scissors',
    article: 'die',
    socraticHint: 'Ends with "-e" (Scher-e) — try the red "die" card!',
  },
  {
    noun: 'Bleistift',
    picture: '✏️',
    meaning: 'pencil',
    article: 'der',
    socraticHint: 'All pens (Stift) are blue — try "der"!',
  },
  {
    noun: 'Lineal',
    picture: '📏',
    meaning: 'ruler',
    article: 'das',
    socraticHint: 'Just like "das Buch", try the green "das" card!',
  },
];

const ACHIEVEMENT = SUBJECT_GAMES[0]!;

export function ArtikelHaeuserGame({ onWin, onExit, initialPhase = 'play' }: GameScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [phase, setPhase] = useState<'play' | 'win'>(initialPhase === 'win' ? 'win' : 'play');
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<Article | null>(initialPhase === 'retry' ? 'der' : null);
  const [result, setResult] = useState<'correct' | 'retry' | null>(
    initialPhase === 'retry' ? 'retry' : null,
  );

  const current = TASKS[step] ?? TASKS[0]!;

  function handlePick(article: Article) {
    if (result === 'correct') return;
    setPicked(article);
    if (article === current.article) {
      setResult('correct');
      oloRef.current?.triggerEmote('proud', 1500);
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
            <Mascot ref={oloRef} mood={mood} size={136} outfit="beanie" />
            <TurnStatus turn={result === 'retry' ? 'thinking' : 'listening'} />

            <div className="olo-stage-stretch">
              <WordCard
                noun={current.noun}
                picture={current.picture}
                meaning={current.meaning}
                article={result === 'correct' ? current.article : null}
              />

              <ArticleChoice picked={picked} result={result} onPick={handlePick} />

              {result === 'retry' && <OloLine tone="hint">{current.socraticHint}</OloLine>}
            </div>
          </div>

          <VoiceSimBar
            voicePhraseDe={`${current.article} ${current.noun}`}
            onSpeak={() => handlePick(current.article)}
          />
        </div>
      </Aura>
    </main>
  );
}
