import { cva, type VariantProps } from 'class-variance-authority'

export { default as Button } from './Button.vue'

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-[transform,background-color,box-shadow,opacity] duration-150 select-none outline-none focus-visible:ring-1 focus-visible:ring-fg/70 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[1.1em] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        accent: 'bg-linear-to-br from-(--a) to-(--b) text-ink shadow-[0_8px_24px_-10px_var(--a)] hover:brightness-110',
        secondary: 'bg-raised text-fg hover:bg-line',
        ghost: 'text-muted hover:bg-raised hover:text-fg',
      },
      size: {
        default: 'h-11 px-5 text-[15px]',
        sm: 'h-9 px-3 text-sm',
        lg: 'h-13 px-6 text-base',
        icon: 'size-10 [&_svg]:size-5',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'default' },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
