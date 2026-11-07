import { useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { cx } from './cx.ts';

export type Article = 'der' | 'die' | 'das';

const ARTICLES: Array<{ article: Article; gender: string }> = [
  { article: 'der', gender: 'masculine' },
  { article: 'die', gender: 'feminine' },
  { article: 'das', gender: 'neuter' },
];

export interface ArticleChoiceProps {
  picked?: Article | null;
  /** Result for the picked card. A wrong pick is `retry`: never shown in red. */
  result?: 'correct' | 'retry' | null;
  onPick?: (article: Article) => void;
}

/** Three large der / die / das cards: a visual prop and a tap fallback for speech. */
export function ArticleChoice({ picked = null, result = null, onPick }: ArticleChoiceProps) {
  return (
    <div className="olo-articles" role="group" aria-label="Choose the article">
      {ARTICLES.map(({ article, gender }) => {
        const state = picked === article ? result : null;
        return (
          <button
            key={article}
            type="button"
            aria-pressed={picked === article}
            className={cx('olo-article', `olo-article-${article}`, state && `is-${state}`)}
            onClick={() => onPick?.(article)}
          >
            <span className="olo-article-word">{article}</span>
            <span className="olo-article-note">
              {state === 'correct' ? (
                <>
                  <Icon name="check" size={16} /> Yes!
                </>
              ) : state === 'retry' ? (
                <>
                  <Icon name="bulb" size={16} /> Look again
                </>
              ) : (
                gender
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface WordCardProps {
  noun: string;
  /** An emoji picture of the noun: support for meaning, not decoration. */
  picture?: string;
  meaning?: string;
  /** Filled in only with the correct article. */
  article?: Article | null;
  prompt?: string;
}

/** The word being solved: blank slot, German noun, picture and meaning. */
export function WordCard({ noun, picture, meaning, article = null, prompt = 'Ergänze den Artikel' }: WordCardProps) {
  return (
    <div className="olo-word">
      <div className="olo-word-prompt">{prompt}</div>
      <div className="olo-word-row">
        <span className={cx('olo-word-slot', article && `olo-slot-${article}`)}>{article ?? ''}</span>
        <span className="olo-word-noun">{noun}</span>
        {picture && (
          <span className="olo-word-pic" aria-hidden="true">
            {picture}
          </span>
        )}
      </div>
      {meaning && (
        <div className="olo-word-meaning">
          {noun} means <b>{meaning}</b>
        </div>
      )}
    </div>
  );
}

export interface ProgressProps {
  total: number;
  done: number;
}

/** One dot per word on the photo; solved words become stars. */
export function Progress({ total, done }: ProgressProps) {
  return (
    <div className="olo-progress" role="img" aria-label={`${done} of ${total} done`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('olo-dot', i < done && 'is-done', i === done && 'is-now')}>
          {i < done && <Icon name="star" size={14} />}
        </span>
      ))}
    </div>
  );
}

export type PhotoStatus = 'sending' | 'looking' | 'ready' | 'blurry';

const PHOTO: Record<PhotoStatus, { icon: 'up' | 'search' | 'check' | 'bulb'; text: string }> = {
  sending: { icon: 'up', text: 'Sending to Olo…' },
  looking: { icon: 'search', text: 'Olo is looking at it' },
  ready: { icon: 'check', text: 'Olo sees your homework' },
  blurry: { icon: 'bulb', text: "A bit dark here. Let's take it closer, with light!" },
};

export interface HomeworkPhotoProps {
  /** Object URL or data URL of the photo the child took. */
  src: string;
  status?: PhotoStatus;
  /** Thumbnail only, for the lesson top bar. */
  compact?: boolean;
  /** Large, in the middle of the lesson while Olo scans it: fills its parent's free space. */
  stage?: boolean;
}

/** Thumbnail of the homework photo and what Olo is doing with it. */
export function HomeworkPhoto({ src, status = 'ready', compact = false, stage = false }: HomeworkPhotoProps) {
  // Width / height of the photo, so the stage frame hugs it and the scan stays on the paper.
  const [ratio, setRatio] = useState(3 / 4);
  if (stage) {
    return (
      <div className={cx('olo-photo', 'olo-photo-stage', `olo-photo-${status}`)}>
        <div className="olo-photo-fit">
          <div className="olo-photo-thumb" style={{ '--ratio': ratio } as CSSProperties}>
            <img
              src={src}
              alt="Your homework"
              className="olo-photo-img"
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setRatio(w / h);
              }}
            />
          </div>
        </div>
      </div>
    );
  }
  const s = PHOTO[status];
  return (
    <div className={cx('olo-photo', `olo-photo-${status}`, compact && 'olo-photo-compact')}>
      <div className="olo-photo-thumb">
        <img src={src} alt="Your homework" className="olo-photo-img" />
      </div>
      {!compact && (
        <div className="olo-photo-status">
          <Icon name={s.icon} size={20} />
          <span>{s.text}</span>
        </div>
      )}
    </div>
  );
}

export interface OloLineProps {
  tone?: 'say' | 'hint' | 'praise';
  children: ReactNode;
}

/** What Olo just said: one or two short sentences, never a chat history. */
export function OloLine({ tone = 'say', children }: OloLineProps) {
  const icon = tone === 'hint' ? 'bulb' : tone === 'praise' ? 'star' : null;
  return (
    <div className={cx('olo-line', `olo-line-${tone}`)}>
      {icon && (
        <span className="olo-line-icon">
          <Icon name={icon} size={20} />
        </span>
      )}
      <p>{children}</p>
    </div>
  );
}
