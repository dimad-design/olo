import { useEffect, useRef, useState } from 'react';
import type { OloHandle } from '../olo/avatar/index.ts';
import type { OutfitSelection } from '../olo/avatar/types.ts';
import { Aura, Button, Mascot, OloLine, Progress, TopBar } from '../olo/index.ts';
import { SUBJECT_GAMES, type SubjectAchievement } from './types.ts';

export interface AchievementWinScreenProps {
  achievement: SubjectAchievement;
  summary?: string;
  onPlayAgain: () => void;
  onFinish: () => void;
}

export function AchievementWinScreen({
  achievement,
  onPlayAgain,
  onFinish,
}: AchievementWinScreenProps) {
  const oloRef = useRef<OloHandle>(null);
  const [wornOutfit, setWornOutfit] = useState<OutfitSelection>(achievement.outfit);

  useEffect(() => {
    const timer = setTimeout(() => {
      oloRef.current?.roll(900, 1);
      oloRef.current?.triggerEmote('proud', 2600);
      oloRef.current?.emitParticles('star', 8);
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="olo-screen">
      <Aura tone="praise">
        <div className="olo-screen-inner olo-session">
          <TopBar
            left={<span className="olo-wordmark">olo</span>}
            center={<Progress total={achievement.totalSteps} done={achievement.totalSteps} />}
            onBye={onFinish}
          />

          <div className="olo-grow olo-center olo-session-stage">
            <Mascot
              ref={oloRef}
              mood="praise"
              size={188}
              outfit={wornOutfit}
              celebrate
            />

            {/* Quick outfit try-on row right under Olo */}
            <div className="olo-outfit-picker" role="group" aria-label="Try outfits on Olo">
              {SUBJECT_GAMES.map((item) => {
                const active = wornOutfit === item.outfit;
                return (
                  <button
                    key={item.outfit}
                    type="button"
                    aria-label={item.outfitLabel}
                    aria-pressed={active}
                    className={`olo-outfit-btn ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setWornOutfit(item.outfit);
                      oloRef.current?.triggerEmote('happy', 1200);
                    }}
                  >
                    <span aria-hidden="true">{item.outfitEmoji}</span>
                  </button>
                );
              })}
            </div>

            <h1>You did it!</h1>

            <OloLine tone="praise">
              New outfit unlocked: {achievement.outfitEmoji} <b>{achievement.outfitLabel}</b>!
            </OloLine>
          </div>

          <div className="olo-actions">
            <Button icon="check" block onClick={onFinish}>
              Done
            </Button>
            <Button variant="glass" size="md" icon="refresh" block onClick={onPlayAgain}>
              Play again
            </Button>
          </div>
        </div>
      </Aura>
    </main>
  );
}
