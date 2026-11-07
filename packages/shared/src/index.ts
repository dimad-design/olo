import exercisesJson from './exercises.json' with { type: 'json' };

export { TUTOR_INSTRUCTIONS, GREETING_INSTRUCTIONS } from './prompt.ts';

export type Article = 'der' | 'die' | 'das';

export interface ArticleItem {
  noun: string;
  article: Article;
  translation: string;
  memoryHint: string;
}

export interface Exercise {
  id: string;
  instructionDe: string;
  instructionEn: string;
  items: ArticleItem[];
}

export const exercises = exercisesJson as Exercise[];

export const IMAGE_BYTE_STREAM_TOPIC = 'images';

export interface TokenResponse {
  serverUrl: string;
  roomName: string;
  participantToken: string;
}
