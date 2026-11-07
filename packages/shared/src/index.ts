import exercisesJson from './exercises.json' with { type: 'json' };

export {
  TUTOR_INSTRUCTIONS,
  GREETING_INSTRUCTIONS,
  PHOTO_INSTRUCTIONS,
  WELCOME_BACK_INSTRUCTIONS,
} from './prompt.ts';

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

// How long the agent keeps a session alive for a child who disconnected (reload, app switch).
// apps/web/api/token.js keeps its own copy of this value.
export const REJOIN_GRACE_SECONDS = 60;

// RPC methods the page calls on the agent.
export const END_SESSION_RPC = 'tutor.end';
export const RESUME_SESSION_RPC = 'tutor.resume';

export interface TokenResponse {
  serverUrl: string;
  roomName: string;
  participantToken: string;
}
