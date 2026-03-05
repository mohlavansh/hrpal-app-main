import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary/80 backdrop-blur-sm border border-white/20 dark:border-white/10 text-white shadow-[0_4px_12px_rgba(0,0,0,0.1)] hover:bg-primary/90 hover:shadow-[0_6px_16px_rgba(0,0,0,0.2)] hover:-translate-y-0.5 transition-all duration-300",
        destructive: "bg-destructive/80 backdrop-blur-sm border border-white/20 dark:border-white/10 text-white shadow-[0_4px_12px_rgba(0,0,0,0.1)] hover:bg-destructive/90 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300",
        outline: "border border-border/50 bg-white/5 dark:bg-black/10 backdrop-blur-sm text-foreground hover:bg-white/10 dark:hover:bg-white/5 hover:border-border transition-all duration-300",
        secondary: "bg-white/10 dark:bg-black/20 backdrop-blur-sm border border-white/20 dark:border-white/10 text-foreground shadow-sm hover:bg-white/20 dark:hover:bg-white/10 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300",
        ghost: "hover:bg-white/10 dark:hover:bg-white/5 hover:backdrop-blur-sm hover:text-foreground text-muted-foreground transition-all duration-300",
        link: "text-primary underline-offset-4 hover:underline transition-all duration-300",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-9 px-4",
        lg: "h-11 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
