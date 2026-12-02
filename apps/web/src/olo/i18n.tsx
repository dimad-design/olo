import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { CHILD_LANGUAGES, type ChildLanguage, isChildLanguage } from '@tutor/shared';
import type { PhotoStatus } from './components/Lesson.tsx';
import type { Turn } from './components/TurnStatus.tsx';

/**
 * Every line the child reads, in each language the page can show. A lesson started from the page
 * also tells the agent this language, so Olo speaks it too. With RU and US the homework words stay
 * German; with DE everything is German.
 */
export interface Copy {
  /** The language pair on the switch: the child's language / the school's, or DE alone. */
  pair: string;
  /** The language's own name, as the dropdown lists it. */
  languageName: string;
  /** What the language pill opens, for screen readers. */
  chooseLanguage: string;
  greeting: string;
  lead: string;
  callFailed: string;
  talk: string;
  calling: string;
  showHomework: string;
  justTalk: string;
  tapMic: string;
  welcomeBack: string;
  keepGoing: string;
  photoFailed: string;
  newPhoto: string;
  micOff: string;
  micOn: string;
  bye: string;
  tapToHear: string;
  homeworkAlt: string;
  /** Nearby mode: the button the child presses to talk to Olo. Olo names it the same way
   * (askButton in packages/shared/src/prompt.ts). */
  ask: string;
  /** Nearby mode: what the same button says while Olo listens, thinks and speaks. */
  askListening: string;
  askThinking: string;
  askSpeaking: string;
  /** Nearby mode: the small photo button next to it. */
  photoShort: string;
  /** Nearby mode: the calm line while Olo waits beside the child. */
  nearbyRest: string;
  turn: Record<Turn, string>;
  photo: Record<PhotoStatus, string>;
}

const COPY: Record<ChildLanguage, Copy> = {
  ru: {
    pair: 'RU/DE',
    languageName: 'Русский',
    chooseLanguage: 'Выбрать язык',
    greeting: 'Привет! Я Оло.',
    lead: 'Покажи домашку, и мы разберёмся вместе.',
    callFailed: 'Оло не услышал звонок. Нажми ещё раз!',
    talk: 'Поговорить с Оло',
    calling: 'Зовём Оло…',
    showHomework: 'Показать домашку',
    justTalk: 'Просто поговорить',
    tapMic: 'Нажми на микрофон и говори',
    welcomeBack: 'С возвращением! Нажми кнопку, и продолжим.',
    keepGoing: 'Продолжить',
    photoFailed: 'Фото до меня не дошло. Давай отправим ещё раз!',
    newPhoto: 'Новое фото',
    micOff: 'Выключить микрофон',
    micOn: 'Включить микрофон',
    bye: 'Пока',
    tapToHear: 'Нажми, чтобы услышать Оло',
    homeworkAlt: 'Твоя домашка',
    ask: 'Спросить Оло',
    askListening: 'Слушаю…',
    askThinking: 'Думаю…',
    askSpeaking: 'Оло говорит',
    photoShort: 'Фото',
    nearbyRest: 'Я рядом. Нажми, если нужна помощь',
    turn: {
      listening: 'Я слушаю',
      thinking: 'Оло думает…',
      speaking: 'Послушай Оло',
      looking: 'Смотрю твою домашку…',
      reconnecting: 'Чиню связь, подожди чуть-чуть…',
    },
    photo: {
      sending: 'Отправляем Оло…',
      looking: 'Оло смотрит',
      ready: 'Оло видит твою домашку',
      blurry: 'Тут темновато. Давай снимем поближе и при свете!',
    },
  },
  en: {
    pair: 'US/DE',
    languageName: 'English',
    chooseLanguage: 'Choose a language',
    greeting: "Hi! I'm Olo.",
    lead: "Show me your homework and we'll figure it out together.",
    callFailed: "Olo couldn't connect. Tap to call Olo again!",
    talk: 'Talk to Olo',
    calling: 'Calling Olo…',
    showHomework: 'Show homework',
    justTalk: 'Just talk',
    tapMic: 'Tap the mic to talk',
    welcomeBack: "You're back! Tap the button and we'll keep going.",
    keepGoing: 'Keep going',
    photoFailed: "That photo didn't reach me. Let's try again!",
    newPhoto: 'New photo',
    micOff: 'Turn the mic off',
    micOn: 'Turn the mic on',
    bye: 'Bye',
    tapToHear: 'Tap to hear Olo',
    homeworkAlt: 'Your homework',
    ask: 'Ask Olo',
    askListening: 'Listening…',
    askThinking: 'Thinking…',
    askSpeaking: 'Olo is talking',
    photoShort: 'Photo',
    nearbyRest: "I'm right here. Tap if you need help",
    turn: {
      listening: "I'm listening",
      thinking: 'Olo is thinking…',
      speaking: 'Listen to Olo',
      looking: 'Looking at your homework…',
      reconnecting: 'Fixing the radio, wait a bit…',
    },
    photo: {
      sending: 'Sending to Olo…',
      looking: 'Olo is looking at it',
      ready: 'Olo sees your homework',
      blurry: "A bit dark here. Let's take it closer, with light!",
    },
  },
  de: {
    pair: 'DE',
    languageName: 'Deutsch',
    chooseLanguage: 'Sprache wählen',
    greeting: 'Hallo! Ich bin Olo.',
    lead: 'Zeig mir deine Hausaufgaben, dann schaffen wir das zusammen.',
    callFailed: 'Olo hat den Anruf nicht gehört. Tipp noch mal!',
    talk: 'Mit Olo reden',
    calling: 'Olo wird gerufen…',
    showHomework: 'Hausaufgaben zeigen',
    justTalk: 'Einfach reden',
    tapMic: 'Tipp aufs Mikro und sprich',
    welcomeBack: 'Da bist du wieder! Tipp auf den Knopf, dann machen wir weiter.',
    keepGoing: 'Weitermachen',
    photoFailed: 'Das Foto ist nicht bei mir angekommen. Versuchen wir es noch mal!',
    newPhoto: 'Neues Foto',
    micOff: 'Mikro ausschalten',
    micOn: 'Mikro einschalten',
    bye: 'Tschüss',
    tapToHear: 'Tipp, um Olo zu hören',
    homeworkAlt: 'Deine Hausaufgaben',
    ask: 'Frag Olo',
    askListening: 'Ich höre zu…',
    askThinking: 'Ich denke nach…',
    askSpeaking: 'Olo spricht',
    photoShort: 'Foto',
    nearbyRest: 'Ich bin da. Tipp, wenn du Hilfe brauchst',
    turn: {
      listening: 'Ich höre zu',
      thinking: 'Olo denkt nach…',
      speaking: 'Hör Olo zu',
      looking: 'Ich schaue mir deine Hausaufgaben an…',
      reconnecting: 'Ich repariere die Verbindung, warte kurz…',
    },
    photo: {
      sending: 'Wird an Olo geschickt…',
      looking: 'Olo schaut es sich an',
      ready: 'Olo sieht deine Hausaufgaben',
      blurry: 'Hier ist es etwas dunkel. Mach das Foto näher und mit mehr Licht!',
    },
  },
};

const DEFAULT_LANGUAGE: ChildLanguage = 'en';
// Renamed on 24 November when the default became English: every earlier visit had saved 'ru'.
const STORAGE_KEY = 'olo.language.v2';

interface LanguageContext {
  language: ChildLanguage;
  copy: Copy;
  setLanguage: (language: ChildLanguage) => void;
}

const Context = createContext<LanguageContext>({
  language: DEFAULT_LANGUAGE,
  copy: COPY[DEFAULT_LANGUAGE],
  setLanguage: () => {},
});

/** Every language the dropdown offers, each in its own words, in the order of CHILD_LANGUAGES. */
export const LANGUAGE_CHOICES = CHILD_LANGUAGES.map((language) => ({
  language,
  name: COPY[language].languageName,
  pair: COPY[language].pair,
}));

function savedLanguage(): ChildLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isChildLanguage(saved)) return saved;
  } catch {
    // Storage can be blocked (private mode); fall back to the default.
  }
  return DEFAULT_LANGUAGE;
}

/** Holds the page language, remembers it in this browser and sets <html lang>. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(savedLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Not remembered; the default comes back on the next visit.
    }
  }, [language]);

  const value: LanguageContext = {
    language,
    copy: COPY[language],
    setLanguage,
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useLanguage = () => useContext(Context);

/** The lines of the current page language. */
export const useCopy = () => useContext(Context).copy;
