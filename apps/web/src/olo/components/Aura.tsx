import type { ReactNode } from 'react';
import { cx } from './cx.ts';

export type AuraTone = 'day' | 'warm' | 'focus' | 'praise';

export interface AuraProps {
  /** `warm` on the start screen, `focus` during a lesson, `praise` on the finish screen. */
  tone?: AuraTone;
  children?: ReactNode;
  className?: string;
}

/** The soft blurred background every screen sits on. */
export function Aura({ tone = 'day', children, className }: AuraProps) {
  return (
    <div className={cx('olo-aura', `olo-aura-${tone}`, className)}>
      <div className="olo-aura-blobs" aria-hidden="true">
        <span className="olo-blob olo-blob-peach" />
        <span className="olo-blob olo-blob-lilac" />
        <span className="olo-blob olo-blob-pink" />
        <span className="olo-blob olo-blob-sky" />
      </div>
      <div className="olo-aura-content">{children}</div>
    </div>
  );
}
