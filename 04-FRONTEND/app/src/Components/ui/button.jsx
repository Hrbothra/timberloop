/**
 * Button — shadcn/ui-style primitive with cva variants.
 * Uses Radix Slot for asChild support. Forest palette comes from tokens.
 */
import { forwardRef } from 'react'
import { Slot } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { cn } from '../../Utils/cn.js'

const buttonVariants = cva(
  'tl-btn-polish inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--c-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:
          'tl-btn-sheen bg-[color:var(--c-btn-bg)] text-[color:var(--c-btn-ink)] shadow-sm hover:-translate-y-px hover:bg-[color:var(--c-btn-bg-hover)] hover:shadow-md',
        moss:
          'tl-btn-sheen bg-[#BFD59B] text-[#0B1912] shadow-sm hover:-translate-y-px hover:bg-[#CFE2AE] hover:shadow-md focus-visible:ring-[#BFD59B] focus-visible:ring-offset-[#0B1912]',
        outline:
          'border border-[color:var(--c-control-border)] bg-transparent text-ink hover:-translate-y-px hover:border-[color:var(--c-primary-500)] hover:bg-surface2',
        ghost: 'text-muted hover:bg-surface2 hover:text-ink',
        subtle: 'bg-surface2 text-ink hover:-translate-y-px hover:bg-line2',
        teal: 'tl-btn-sheen bg-[color:var(--c-teal-mid)] text-white shadow-sm hover:-translate-y-px hover:bg-[color:var(--c-teal-deep)]',
        plum: 'tl-btn-sheen bg-[color:var(--c-plum-mid)] text-white shadow-sm hover:-translate-y-px hover:bg-[color:var(--c-plum-deep)]',
        danger: 'text-danger hover:bg-danger/10',
      },
      size: {
        sm: 'min-h-9 px-3.5 py-1.5 text-[13px]',
        default: 'min-h-11 px-5 py-2.5',
        lg: 'min-h-12 px-6 py-3 text-[15px]',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export const Button = forwardRef(function Button(
  { className, variant, size, asChild = false, type, ...props },
  ref,
) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type || 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
})

export { buttonVariants }
