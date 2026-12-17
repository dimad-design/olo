export { type SpeechRules, type TutorPrompts, speechRules, tutorPrompts } from './prompt.ts';
export {
  type Addressee,
  type Answer,
  type Label,
  LabelStripper,
  MAX_LABEL_LENGTH,
  TRIES_BEFORE_SOLVING,
  TryCounter,
  splitLabel,
} from './tries.ts';

/**
 * Languages Olo can speak with the child. With en and ru the homework stays German; with de Olo
 * speaks only German, and English only for English homework.
 */
export const CHILD_LANGUAGES = ['en', 'ru', 'de'] as const;
export type ChildLanguage = (typeof CHILD_LANGUAGES)[number];

export const isChildLanguage = (value: unknown): value is ChildLanguage =>
  (CHILD_LANGUAGES as readonly unknown[]).includes(value);

// Attribute on the child's participant, set from the token, that tells the agent which language
// to speak: the one on the page's language switch. apps/web/api/token.js keeps its own copy.
export const LANGUAGE_ATTRIBUTE = 'olo.language';

/**
 * How Olo runs a lesson. "lesson": he leads through the worksheet, item by item. "nearby": he
 * says what he sees on the photo, then waits until the child asks (design doc 6.10).
 */
export const LESSON_MODES = ['lesson', 'nearby'] as const;
export type LessonMode = (typeof LESSON_MODES)[number];

export const isLessonMode = (value: unknown): value is LessonMode =>
  (LESSON_MODES as readonly unknown[]).includes(value);

/** The mode of a link without ?mode= (since 14 November): Olo nearby. ?mode=lesson is the old one.
 * apps/web/api/token.js keeps its own copy of this value. */
export const DEFAULT_LESSON_MODE: LessonMode = 'nearby';

// Attribute on the child's participant, set from the token, that tells the agent the mode.
// apps/web/api/token.js keeps its own copy of this value.
export const MODE_ATTRIBUTE = 'olo.mode';

export const IMAGE_BYTE_STREAM_TOPIC = 'images';

// How long the agent keeps a session alive for a child who disconnected (reload, app switch).
// apps/web/api/token.js keeps its own copy of this value.
export const REJOIN_GRACE_SECONDS = 60;

// RPC methods the page calls on the agent.
export const END_SESSION_RPC = 'tutor.end';
export const RESUME_SESSION_RPC = 'tutor.resume';
/** Nearby mode: the child pressed "Ask Olo". Olo stops talking, if he is, and listens. */
export const ASK_RPC = 'tutor.ask';

/**
 * Nearby mode: whether the child is talking with Olo ("open") or working alone ("closed"). The
 * agent publishes it in this attribute; the page keeps the microphone on only while it is open.
 */
export type TalkState = 'open' | 'closed';
export const TALK_ATTRIBUTE = 'olo.talk';

/**
 * Nearby mode with an open microphone: the talk opens when the child joins and never closes, so
 * the child speaks to Olo whenever they like, with no button. Olo stays silent on speech not
 * meant for him (the label's "to: aside"). False brings back the button: the mic is on only
 * after "Ask Olo" or a photo, until Olo hands the work back or 15 s of silence.
 */
export const NEARBY_OPEN_MIC = true;

/** Body of POST /api/token. */
export interface TokenRequest {
  /** Anything else, or none, starts DEFAULT_LESSON_MODE. */
  mode?: LessonMode;
  /** The language on the page's switch. None: the agent's CHILD_LANGUAGE. */
  language?: ChildLanguage;
}

export interface TokenResponse {
  serverUrl: string;
  roomName: string;
  participantToken: string;
  /** The mode put in the token, so a reloaded page shows the lesson the agent runs. */
  mode: LessonMode;
  /** The language put in the token, if the page sent one. */
  language?: ChildLanguage;
}
