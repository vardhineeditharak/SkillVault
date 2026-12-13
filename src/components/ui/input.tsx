import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-lg border border-[#ededed]/[0.1] bg-[#19191b] px-3 py-2 text-[14px] text-[#ededed] placeholder:text-[#85858b] transition-[border-color,background-color] duration-150 focus-visible:border-[#ededed]/35 focus-visible:bg-[#232325] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
