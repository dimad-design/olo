export { type TutorPrompts, tutorPrompts } from './prompt.ts';
export {
  type Answer,
  type Label,
  LabelStripper,
  MAX_LABEL_LENGTH,
  TRIES_BEFORE_SOLVING,
  TryCounter,
  splitLabel,
} from './tries.ts';

/** Languages Olo can speak with the child; German stays the language of the homework. */
export const CHILD_LANGUAGES = ['en', 'ru'] as const;
export type ChildLanguage = (typeof CHILD_LANGUAGES)[number];

export const isChildLanguage = (value: string): value is ChildLanguage =>
  (CHILD_LANGUAGES as readonly string[]).includes(value);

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
