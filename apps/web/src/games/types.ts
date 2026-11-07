import type { OutfitSelection } from '../olo/avatar/types.ts';

export type SubjectGameId =
  | 'daz-artikel-haeuser'
  | 'deutsch-wortarten-detektei'
  | 'mathe-zahlen-zug'
  | 'sachunterricht-lesespur'
  | 'kunst-elfchen';

export interface SubjectAchievement {
  gameId: SubjectGameId;
  /** Short 1-2 word label for 7-10 y.o. children (Icon + short word). */
  shortTitle: string;
  /** One short line under the title on the start screen tile. */
  subtitle: string;
  badgeEmoji: string;
  outfit: Exclude<OutfitSelection, 'auto' | 'none'>;
  outfitEmoji: string;
  outfitLabel: string;
  totalSteps: number;
}

export const SUBJECT_GAMES: readonly SubjectAchievement[] = [
  {
    gameId: 'daz-artikel-haeuser',
    shortTitle: 'der · die · das',
    subtitle: 'Sort school things',
    badgeEmoji: '🎒',
    outfit: 'beanie',
    outfitEmoji: '🧢',
    outfitLabel: 'Beanie',
    totalSteps: 3,
  },
  {
    gameId: 'deutsch-wortarten-detektei',
    shortTitle: 'Wortarten',
    subtitle: 'Be a word detective',
    badgeEmoji: '🔍',
    outfit: 'roundGlasses',
    outfitEmoji: '👓',
    outfitLabel: 'Glasses',
    totalSteps: 3,
  },
  {
    gameId: 'mathe-zahlen-zug',
    shortTitle: 'Zahlen 1–10',
    subtitle: 'Count with the train',
    badgeEmoji: '🚂',
    outfit: 'sunglasses',
    outfitEmoji: '🕶️',
    outfitLabel: 'Shades',
    totalSteps: 3,
  },
  {
    gameId: 'sachunterricht-lesespur',
    shortTitle: 'Schulweg',
    subtitle: 'Find places at school',
    badgeEmoji: '🧭',
    outfit: 'scarf',
    outfitEmoji: '🧣',
    outfitLabel: 'Scarf',
    totalSteps: 3,
  },
  {
    gameId: 'kunst-elfchen',
    shortTitle: 'Farben',
    subtitle: 'Color the pictures',
    badgeEmoji: '🎨',
    outfit: 'crown',
    outfitEmoji: '👑',
    outfitLabel: 'Crown',
    totalSteps: 3,
  },
] as const;

export interface GameScreenProps {
  onWin: (gameId: SubjectGameId) => void;
  onExit: () => void;
  initialPhase?: 'intro' | 'play' | 'retry' | 'win';
}
