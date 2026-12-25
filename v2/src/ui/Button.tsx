import { motion, type HTMLMotionProps } from 'motion/react'
import clsx from 'clsx'
import { sfx } from '../core/fx'

type Variant = 'pieno' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  icon?: React.ReactNode
  children?: React.ReactNode
}

const VARIANTS: Record<Variant, string> = {
  pieno: 'tasto font-display tracking-wide',
  outline: 'border-2 border-[var(--bordo-su)] text-text bg-[var(--legno-notte)]/80 shadow-[0_3px_0_rgb(0_0_0/0.4)] font-display tracking-wide',
  ghost: 'bg-white/5 text-text border border-white/15 hover:bg-white/10',
  danger: 'bg-[#c43d2c] text-white font-semibold shadow-[0_4px_0_#7a1c12,0_8px_14px_rgb(0_0_0/0.4)]',
}

const SIZES: Record<Size, string> = {
  sm: 'h-10 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-5 text-base gap-2 rounded-xl',
  lg: 'h-14 px-7 text-lg gap-2.5 rounded-2xl',
}

export function Button({ variant = 'pieno', size = 'md', icon, className, children, disabled, onClick, ...rest }: ButtonProps) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { y: 1, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      disabled={disabled}
      onClick={(e) => {
        sfx('tap')
        onClick?.(e)
      }}
      className={clsx(
        'inline-flex select-none items-center justify-center whitespace-nowrap transition-[filter,opacity]',
        'disabled:cursor-not-allowed disabled:opacity-45 enabled:hover:brightness-110',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </motion.button>
  )
}
