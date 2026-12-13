import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "pressable inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ededed]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141415] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[#ededed] text-[#141415] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] hover:bg-white",
        secondary:
          "bg-[#232325] text-[#ededed] border border-[#ededed]/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover-surface",
        outline:
          "border border-[#ededed]/[0.12] bg-transparent text-[#ededed] hover-surface",
        ghost:
          "bg-transparent text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]",
        destructive:
          "bg-[#e5484d]/15 text-[#f3a6a8] border border-[#e5484d]/30 hover:bg-[#e5484d]/25",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-[13px]",
        lg: "h-11 rounded-lg px-5 text-[14px]",
        icon: "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
