import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'accent' | 'secondary'

const variants: Record<Variant, string> = {
  primary: 'bg-charcoal text-white hover:bg-charcoal-2',
  accent: 'bg-accent text-white hover:bg-charcoal',
  secondary: 'border border-control bg-surface text-ink hover:bg-subtle',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
}

export function Button({ variant = 'secondary', className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-100 [&>svg]:size-[18px] [&>svg]:shrink-0 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
