import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const buttonVariants = cva(
  "inline-flex cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] text-[13px] font-[590] leading-none transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[linear-gradient(180deg,var(--mac-accent-top)_0%,var(--mac-accent)_100%)] text-[var(--mac-on-accent)] shadow-[0_1px_2px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] hover:brightness-[1.06] active:brightness-[0.94] active:shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)]",
        outline:
          "border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] hover:bg-[var(--mac-row-hover)]",
        secondary:
          "bg-[var(--mac-row-hover)] text-[var(--mac-text)] hover:brightness-[0.97] dark:hover:brightness-110",
        ghost:
          "bg-transparent text-[var(--mac-text)] hover:bg-[var(--mac-row-hover)] active:bg-[var(--mac-border-soft)]",
      },
      size: {
        default: "h-8 min-w-8 px-3.5",
        sm: "h-8 min-w-8 px-3",
        lg: "h-9 min-w-9 px-4 text-[13px]",
        icon: "h-8 w-8 min-w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    return <button ref={ref} type={type} className={classes} {...props} />;
  }
);
Button.displayName = "Button";

export { Button };
