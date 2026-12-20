import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline';
type ButtonSize = 'sm' | 'md' | 'icon';

interface StudioButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0E0F12] text-[#FFFFFF] font-medium hover:bg-[#23262E] shadow-sm rounded-full',
  secondary:
    'border border-black/[0.1] bg-white/90 text-[#0E0F12] font-medium hover:bg-[#F3F4F6] hover:border-black/[0.18] rounded-lg',
  outline:
    'border border-black/[0.12] bg-white/75 text-[#4A4D55] font-medium hover:border-black/[0.24] hover:text-[#0E0F12] rounded-lg',
  ghost:
    'text-[#4A4D55] font-medium hover:bg-black/[0.05] hover:text-[#0E0F12] rounded-lg',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs',
  md: 'h-9 px-4 text-xs',
  icon: 'h-9 w-9',
};

export function StudioButton({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: StudioButtonProps) {
  return (
    <button
      type={type}
      className={`tactile-press inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12] focus-visible:ring-offset-2 focus-visible:ring-offset-white ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function KbdHint({ children }: { children: string }) {
  return (
    <kbd className="hidden sm:inline-flex items-center rounded border border-current/20 bg-current/10 px-1.5 py-0.5 font-mono text-[10px] leading-none opacity-80">
      {children}
    </kbd>
  );
}
