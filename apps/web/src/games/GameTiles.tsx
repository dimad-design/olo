import { SUBJECT_GAMES, type SubjectGameId } from './types.ts';

export interface GameTilesProps {
  onPlay: (gameId: SubjectGameId) => void;
}

/** A row of game cards that scrolls sideways, shown above the start screen's main button. */
export function GameTiles({ onPlay }: GameTilesProps) {
  return (
    <div className="olo-game-row" role="group" aria-label="Games">
      {SUBJECT_GAMES.map((game) => (
        <button
          key={game.gameId}
          type="button"
          className="olo-game-card"
          onClick={() => onPlay(game.gameId)}
        >
          <span className="olo-game-card-icon" aria-hidden="true">
            {game.badgeEmoji}
          </span>
          <span className="olo-game-card-text">
            <span className="olo-game-card-title" lang="de">
              {game.shortTitle}
            </span>
            <span className="olo-game-card-sub">{game.subtitle}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
