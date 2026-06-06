import type { ButtonHTMLAttributes, ReactNode } from 'react';

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  children: ReactNode;
  variant?: 'primary' | 'ghost';
};

export function IconButton({ children, className = '', label, variant = 'ghost', ...props }: IconButtonProps) {
  return (
    <button className={`icon-button icon-button--${variant} ${className}`.trim()} type="button" aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
