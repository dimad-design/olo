import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the one main action per screen. */
  variant?: 'primary' | 'glass' | 'ink' | 'quiet';
  /** `lg` 64px, `md` 56px, `sm` 44px (only for the top-bar Bye). */
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  /** Full width. */
  block?: boolean;
}

/** Pill button: an icon and a short word. */
export function Button({
  variant = 'primary',
  size = 'lg',
  icon,
  block = false,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cx('olo-btn', `olo-btn-${variant}`, `olo-btn-${size}`, block && 'olo-btn-block', className)}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 20 : 24} />}
      {children != null && <span>{children}</span>}
    </button>
  );
}
