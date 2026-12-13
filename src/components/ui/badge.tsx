import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border px-2 py-1 text-[12px] font-normal leading-none transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "border-[#ededed]/[0.16] bg-[#232325] text-[#ededed]",
        secondary: "border-[#ededed]/[0.08] bg-[#19191b] text-[#a1a1a6]",
        outline: "border-[#ededed]/[0.1] bg-transparent text-[#a1a1a6]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
