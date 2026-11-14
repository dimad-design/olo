// Olo design system for the web client. Import './olo/tokens.css' and './olo/olo.css' once in main.tsx.
export { Aura, type AuraProps, type AuraTone } from './components/Aura.tsx';
export { Button, type ButtonProps } from './components/Button.tsx';
export {
  AskBar,
  Composer,
  LanguageSwitch,
  ReplyChip,
  TopBar,
  type AskBarProps,
  type AskState,
  type ComposerProps,
  type ReplyChipProps,
  type TopBarProps,
} from './components/Controls.tsx';
export { Icon, type IconName, type IconProps } from './components/Icon.tsx';
export {
  ArticleChoice,
  HomeworkPhoto,
  OloLine,
  Progress,
  WordCard,
  type Article,
  type ArticleChoiceProps,
  type HomeworkPhotoProps,
  type OloLineProps,
  type PhotoStatus,
  type ProgressProps,
  type WordCardProps,
} from './components/Lesson.tsx';
export { Mascot, type MascotProps, type Mood } from './components/Mascot.tsx';
export { playAskSound } from './earcon.ts';
export { LanguageProvider, useCopy, useLanguage, type Copy } from './i18n.tsx';
export { TurnStatus, type Turn, type TurnStatusProps } from './components/TurnStatus.tsx';
export { LoadingScreen, type LoadingScreenProps } from './screens/LoadingScreen.tsx';
export { SessionScreen, type SessionScreenProps } from './screens/SessionScreen.tsx';
export { StartScreen, type StartScreenProps } from './screens/StartScreen.tsx';
