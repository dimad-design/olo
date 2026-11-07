import type { ComponentType } from 'react';
import './games.css';
import { ArtikelHaeuserGame } from './ArtikelHaeuserGame.tsx';
import { ElfchenKunstGame } from './ElfchenKunstGame.tsx';
import { LesespurSchuleGame } from './LesespurSchuleGame.tsx';
import { WortartenDetekteiGame } from './WortartenDetekteiGame.tsx';
import { ZahlenZugKioskGame } from './ZahlenZugKioskGame.tsx';
import type { GameScreenProps, SubjectGameId } from './types.ts';

export { SUBJECT_GAMES, type GameScreenProps, type SubjectAchievement, type SubjectGameId } from './types.ts';

/** The screen that plays each game. */
export const GAME_SCREENS: Record<SubjectGameId, ComponentType<GameScreenProps>> = {
  'daz-artikel-haeuser': ArtikelHaeuserGame,
  'deutsch-wortarten-detektei': WortartenDetekteiGame,
  'mathe-zahlen-zug': ZahlenZugKioskGame,
  'sachunterricht-lesespur': LesespurSchuleGame,
  'kunst-elfchen': ElfchenKunstGame,
};
